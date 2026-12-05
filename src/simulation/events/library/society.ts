import type { LifeEventDef } from '../types';
import { setTrack, titleFor } from '../../careers';
import { employed, lonely, recent, t } from './helpers';

/** Society and the wider world: politics, technology, migration, environment. */
export const SOCIETY_EVENTS: LifeEventDef[] = [
  {
    id: 'political-unrest',
    label: 'political unrest',
    category: 'unexpected',
    domain: 'world',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'external',
    ages: [16, 95],
    attributes: [],
    photo: ['everyday-crowd', 'city-rain'],
    cooldown: 3,
    eligible: (_s, c) => c.year.political > 0,
    weight: () => 0.3,
    text: () => ({ title: 'Political unrest', detail: 'Protests, a contested election and policies that change overnight. Plans start to feel provisional.' }),
    effects: { stats: { stress: 8, mood: -4 } },
    followUps: [{ id: 'emigrate', factor: 2, years: 3 }],
    factors: () => [{ kind: 'world', label: 'Political instability' }],
  },
  {
    id: 'automation',
    label: 'automation',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'external',
    ages: [20, 66],
    attributes: ['curiosity', 'intelligence'],
    photo: ['work-office', 'architecture-towers'],
    once: true,
    eligible: (s, c) => employed(s) && c.year.technology > 0,
    weight: (s) => 0.12 - t(s.traits.intelligence) * 0.04 - s.level * 0.006,
    text: () => ({ title: 'Their role is automated away', detail: 'New software does in an afternoon what their team did in a month. The team is “restructured”.' }),
    effects: { stats: { mood: -8, confidence: -5, stress: 10 } },
    apply: ({ state: s }) => {
      setTrack(s, 'between', s.level);
      s.flags.automated = s.age;
    },
    followUps: [{ id: 'retrain', factor: 4, years: 3 }],
    factors: () => [{ kind: 'world', label: 'A wave of technological change' }],
  },
  {
    id: 'retrain',
    label: 'retraining',
    category: 'career',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [20, 62],
    attributes: ['curiosity', 'discipline'],
    photo: ['work-code', 'portrait-arch'],
    cooldown: 10,
    eligible: (s) => s.track === 'between' && s.flags.exited === undefined,
    weight: (s) => 0.04 + t(s.traits.curiosity) * 0.05 + t(s.traits.discipline) * 0.03,
    text: () => ({ title: 'Retrains for a new field', detail: 'A year of evening courses and a loan to pay for them, then a first job in a different world.' }),
    effects: { stats: { growth: 10, motivation: 10 }, debt: 6000 },
    apply: ({ state: s }) => {
      setTrack(s, s.education === 'degree' ? 'employee' : 'entry', 1);
      s.flags.retrained = s.age;
      s.title = titleFor(s);
    },
  },
  {
    id: 'environmental-disaster',
    label: 'an environmental disaster',
    category: 'unexpected',
    domain: 'place',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'external',
    ages: [10, 95],
    attributes: ['luck'],
    photo: ['rain-water', 'fog-forest'],
    cooldown: 5,
    eligible: (_s, c) => c.year.environment > 0,
    weight: (_s, c) => 0.25 + c.year.environment * 0.2,
    text: (s) =>
      s.home
        ? { title: 'A flood reaches their home', detail: 'Water to the second stair. Months of repairs, and an insurance claim that covers less than they hoped.' }
        : { title: 'A wildfire forces them to leave', detail: 'They evacuate with one bag. The building survives; the summer does not.' },
    effects: { savings: [-20000, -3000], stats: { stress: 14, mood: -6 } },
    factors: () => [{ kind: 'world', label: 'An environmental disaster in the region' }],
  },
  {
    id: 'emigrate',
    label: 'starting over abroad',
    category: 'unexpected',
    domain: 'place',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [19, 58],
    attributes: ['curiosity', 'risk', 'attachment'],
    photo: ['travel-flight', 'travel-road', 'city-night'],
    once: true,
    eligible: (s) => s.location === 'home' && s.children < 2,
    weight: (s, c) =>
      Math.max(0, 0.002 + c.year.political * 0.025 + (s.track === 'between' || s.flags.poverty !== undefined ? 0.006 : 0) + t(s.traits.curiosity) * 0.003 + t(s.traits.independence) * 0.002 - t(s.traits.attachment) * 0.002),
    text: (_s, c) => ({
      title: 'Starts over in another country',
      detail: c.year.political > 0 ? 'With the country in turmoil, they pack two suitcases and leave for somewhere they have only visited once.' : 'A one-way ticket, a friend’s sofa and a language they half speak.',
    }),
    effects: { stats: { family: -15, social: -18, growth: 10, stress: 10, curiosity: 4 } },
    apply: ({ state: s }) => {
      s.location = 'abroad';
      s.flags.abroad = s.age;
      s.flags.emigrated = s.age;
      if (employed(s)) setTrack(s, 'between', Math.max(0, s.level - 1));
    },
    followUps: [{ id: 'loneliness', factor: 2, years: 2 }, { id: 'close-friends', factor: 1.5, years: 4 }, { id: 'return-home', factor: 1.3, years: 8 }],
  },
  {
    id: 'return-home',
    label: 'moving back home',
    category: 'family',
    domain: 'place',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [22, 85],
    attributes: ['attachment'],
    photo: ['lake-cabin', 'travel-road'],
    cooldown: 10,
    eligible: (s) => s.location === 'abroad' && s.flags.abroad !== undefined && s.age - s.flags.abroad >= 3,
    weight: (s) => 0.02 + t(s.traits.attachment) * 0.03 + (lonely(s) ? 0.03 : 0) + (recent(s, 'ev:parent-ill', 2) || recent(s, 'ev:caregiver', 2) ? 0.08 : 0),
    text: () => ({ title: 'Moves back home', detail: 'After years away, they come back. The town is smaller than they remember; their parents are older.' }),
    effects: { stats: { family: 15, social: -8 } },
    apply: ({ state: s }) => {
      s.location = 'home';
      s.flags.returned = s.age;
    },
  },
  {
    id: 'changing-times',
    label: 'changing times',
    category: 'unexpected',
    domain: 'career',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'external',
    ages: [20, 70],
    attributes: ['curiosity'],
    photo: ['work-code', 'everyday-coffee'],
    cooldown: 8,
    eligible: (s, c) => employed(s) && (c.year.technology > 0 || c.year.boom > 0),
    weight: () => 0.08,
    text: () => ({ title: 'Changing times open a door', detail: 'Their employer goes remote. Two hours of commuting a day turn into mornings with their own life in them.' }),
    effects: { stats: { satisfaction: 8, stress: -6, mood: 4 } },
    factors: () => [{ kind: 'world', label: 'Social and technological change' }],
  },
];
