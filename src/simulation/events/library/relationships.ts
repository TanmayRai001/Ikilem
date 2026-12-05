import type { LifeEventDef } from '../types';
import { recent, single, t, together } from './helpers';

export const RELATIONSHIP_EVENTS: LifeEventDef[] = [
  {
    id: 'fall-in-love',
    label: 'falling in love',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [16, 75],
    attributes: ['social', 'confidence'],
    photo: ['hands-reach', 'relationship-dusk', 'relationship-ride'],
    cooldown: 1,
    eligible: (s) => single(s),
    // Not everyone pairs up: odds are moderate and shaped by temperament and mood.
    weight: (s) => (0.06 + t(s.traits.social) * 0.09 + t(s.traits.confidence) * 0.04 + t(s.traits.empathy) * 0.02) * (s.age > 45 ? 0.55 : 1) * (s.mood < 35 ? 0.6 : 1),
    text: (s, _c, r) =>
      s.age > 55
        ? { title: 'Love arrives late, and unexpectedly', detail: 'Someone from a walking group, a widower with terrible jokes. Neither of them was looking.' }
        : s.flags.firstLove === undefined
        ? { title: 'A first serious relationship', detail: r.pick(['It starts as a friendship and quietly becomes more.', 'They meet at a friend’s party and keep talking for hours.']) }
        : { title: 'Falls in love', detail: r.pick(['An introduction through friends turns into something more.', 'A chance conversation that keeps going.', 'Someone from work, carefully at first.']) },
    effects: { stats: { mood: [8, 14], social: 3 } },
    apply: ({ state: s }, r) => {
      s.flags.firstLove ??= s.age;
      s.relationship = { status: 'dating', quality: Math.round(48 + r.normal() * 12), years: 0 };
    },
    factors: (s) => (s.traits.social > 62 ? [{ kind: 'disposition', label: 'Sociable and easy to meet' }] : s.traits.social < 40 ? [{ kind: 'disposition', label: 'Despite a reserved nature' }] : []),
  },
  {
    id: 'unexpected-breakup',
    label: 'a breakup',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [16, 75],
    attributes: ['steadiness', 'social'],
    photo: ['solitude-house', 'rain-window'],
    eligible: (s) => s.relationship.status === 'dating' || s.relationship.status === 'partnered',
    weight: (s) => 0.035 + Math.max(0, 50 - s.relationship.quality) * 0.004 + (s.stress > 65 ? 0.03 : 0),
    text: (s, _c, r) => ({
      title: 'An unexpected breakup',
      detail: s.relationship.quality > 55 ? r.pick(['It ends without warning. Their partner has already decided.', 'A long conversation, and then it is over.']) : 'Months of distance end in one quiet conversation.',
    }),
    effects: { stats: { mood: [-20, -12], motivation: -8, social: -4 } },
    apply: ({ state: s }) => {
      s.relationship = { status: 'single', quality: 0, years: 0 };
      s.flags.breakup = s.age;
    },
    lasting: [{ key: 'mood', amount: -4, years: 2, fade: true }],
    followUps: [
      { id: 'loneliness', factor: 2, years: 3 },
      { id: 'unhealthy-coping', factor: 1.5, years: 2 },
      { id: 'new-interest', factor: 1.5, years: 3 },
      { id: 'fall-in-love', factor: 0.6, years: 1 },
    ],
  },
  {
    id: 'relationship-conflict',
    label: 'conflict at home',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'circumstance',
    ages: [18, 80],
    attributes: ['steadiness', 'social'],
    photo: ['rain-window', 'portrait-gaze'],
    cooldown: 2,
    eligible: (s) => together(s),
    weight: (s) => 0.04 + Math.max(0, s.stress - 55) * 0.003 + (s.substance === 'struggling' ? 0.08 : 0) + s.children * 0.01 + (s.flags.workaholic !== undefined ? 0.03 : 0),
    text: () => ({ title: 'A season of arguments', detail: 'Small irritations harden into the same argument, again and again.' }),
    effects: { stats: { quality: [-14, -8], stress: 6, mood: -5 } },
    followUps: [
      { id: 'unexpected-breakup', factor: 1.6, years: 2 },
      { id: 'reconcile-partner', factor: 2.5, years: 2 },
    ],
    factors: (s) => [
      ...(s.stress > 60 ? [{ kind: 'circumstance' as const, label: 'High stress at home and work' }] : []),
      ...(s.substance === 'struggling' ? [{ kind: 'circumstance' as const, label: 'Substance use straining the relationship' }] : []),
    ],
  },
  {
    id: 'reconcile-partner',
    label: 'reconciliation',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [18, 80],
    attributes: ['social', 'steadiness'],
    photo: ['hands-reach', 'relationship-ride'],
    eligible: (s) => together(s) && s.relationship.quality < 60,
    weight: (s) => 0.02 + t(s.traits.social) * 0.03,
    text: () => ({ title: 'They find their way back to each other', detail: 'A weekend away, an honest conversation, and the arguments lose their edge.' }),
    effects: { stats: { quality: [12, 20], mood: 6, stress: -5 } },
    followUps: [{ id: 'unexpected-breakup', factor: 0.6, years: 2 }],
  },
  {
    id: 'betrayal',
    label: 'a betrayal',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'major',
    tone: 'negative',
    origin: 'random',
    ages: [20, 75],
    attributes: ['steadiness'],
    photo: ['portrait-silhouette', 'rain-water'],
    once: true,
    eligible: (s) => together(s) && s.relationship.years >= 1,
    weight: (s) => 0.008 + Math.max(0, 45 - s.relationship.quality) * 0.0006,
    text: () => ({ title: 'A betrayal comes to light', detail: 'They discover their partner has been seeing someone else.' }),
    effects: { stats: { quality: [-35, -25], mood: [-22, -14], stress: 14, confidence: -5 } },
    response: {
      prompt: 'Their partner has been unfaithful. How do they respond?',
      ask: true,
      options: [
        {
          id: 'rebuild',
          label: 'Try to rebuild trust',
          summary: 'Stay, with counselling and honesty.',
          headline: 'Chooses to try to rebuild',
          affinity: (s) => s.relationship.quality + s.children * 20 + s.traits.steadiness * 0.5,
          effects: { stats: { quality: 8 } },
          lasting: [{ key: 'quality', amount: 3, years: 3 }],
          followUps: [{ id: 'unexpected-breakup', factor: 1.4, years: 3 }],
        },
        {
          id: 'leave',
          label: 'End the relationship',
          summary: 'Leave and start again.',
          headline: 'Ends the relationship',
          affinity: (s) => (100 - s.relationship.quality) + s.traits.confidence * 0.5,
          apply: ({ state: s }) => {
            if (s.relationship.status === 'married') {
              s.savings = Math.round(s.savings * 0.55);
              if (s.home) s.home = { value: s.home.value * 0.5, mortgage: s.home.mortgage * 0.5 };
              s.flags.divorced = s.age;
            }
            s.relationship = { status: 'separated', quality: 0, years: 0 };
          },
          effects: { stats: { mood: -6 } },
          followUps: [{ id: 'loneliness', factor: 1.8, years: 3 }, { id: 'major-growth', factor: 1.6, years: 4 }],
        },
      ],
    },
  },
  {
    id: 'losing-touch',
    label: 'losing touch with friends',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'circumstance',
    ages: [24, 80],
    attributes: ['social'],
    photo: ['solitude-lake', 'city-dusk'],
    cooldown: 5,
    eligible: (s) => s.social > 30,
    weight: (s) => 0.03 + s.children * 0.015 + (s.location === 'abroad' ? 0.03 : 0) + (s.flags.workaholic !== undefined ? 0.02 : 0),
    text: () => ({ title: 'Old friends drift away', detail: 'Messages go unanswered for months; nobody quite decides to stop.' }),
    effects: { stats: { social: [-12, -6], mood: -3 } },
    followUps: [{ id: 'loneliness', factor: 1.5, years: 3 }],
  },
  {
    id: 'life-changing-meeting',
    label: 'a life-changing friendship',
    category: 'relationships',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [17, 70],
    attributes: ['social', 'curiosity'],
    photo: ['relationship-friends', 'portrait-arch'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.01 + t(s.traits.curiosity) * 0.012 + t(s.traits.social) * 0.008,
    text: (_s, _c, r) => ({
      title: 'Meets someone who changes their life',
      detail: r.pick(['A stranger on a long train journey becomes a lifelong friend and a different way of seeing things.', 'A neighbour twice their age teaches them to look at their life more honestly.']),
    }),
    effects: { stats: { growth: [7, 12], motivation: 10, mood: 6, social: 6 } },
    followUps: [
      { id: 'new-interest', factor: 2, years: 3 },
      { id: 'career-change', factor: 1.5, years: 4 },
      { id: 'major-growth', factor: 1.5, years: 3 },
    ],
  },
  {
    id: 'close-friends',
    label: 'new close friends',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [16, 80],
    attributes: ['social'],
    photo: ['relationship-friends', 'relationship-together'],
    cooldown: 6,
    eligible: () => true,
    weight: (s) => 0.04 + t(s.traits.social) * 0.03 + (s.social < 40 ? 0.02 : 0) + s.interests * 0.006,
    text: () => ({ title: 'Finds their people', detail: 'A new circle of friends that feels like home.' }),
    effects: { stats: { social: [9, 14], mood: 5 } },
    followUps: [{ id: 'loneliness', factor: 0.5, years: 3 }],
  },
  {
    id: 'friendship-breaks',
    label: 'a broken friendship',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'random',
    ages: [16, 80],
    attributes: ['social', 'steadiness'],
    photo: ['fog-forest', 'portrait-young'],
    cooldown: 8,
    eligible: (s) => s.social > 25,
    weight: (s) => 0.02 + (s.stress > 60 ? 0.02 : 0),
    text: () => ({ title: 'A friendship breaks', detail: 'An old friend becomes a stranger after one argument too many.' }),
    effects: { stats: { social: -10, mood: -4 } },
  },
  {
    id: 'reconnect-friend',
    label: 'reconnecting with an old friend',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [25, 85],
    attributes: ['social'],
    photo: ['everyday-coffee', 'relationship-friends'],
    cooldown: 8,
    eligible: (s) => recent(s, 'ev:losing-touch', 10) || recent(s, 'ev:friendship-breaks', 10) || s.social < 45,
    weight: () => 0.03,
    text: () => ({ title: 'An old friend gets back in touch', detail: 'Years fall away over one long dinner.' }),
    effects: { stats: { social: 8, mood: 5 } },
  },
  {
    id: 'leave-long-term',
    label: 'leaving a long relationship',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [25, 85],
    attributes: ['confidence', 'curiosity'],
    photo: ['fog-road', 'solitude-house'],
    cooldown: 10,
    eligible: (s) => together(s) && s.relationship.years >= 6,
    weight: (s) => 0.006 + Math.max(0, 50 - s.relationship.quality) * 0.0012 + (recent(s, 'identityShift', 3) ? 0.03 : 0) + (recent(s, 'ownPath', 3) ? 0.015 : 0),
    text: (s) => ({
      title: 'Leaves a long-term relationship',
      detail: `After ${s.relationship.years} years, they realise they have been living alongside someone rather than with them, and leave.`,
    }),
    effects: { stats: { mood: -10, growth: 6, motivation: 4, stress: 8 } },
    apply: ({ state: s }) => {
      if (s.relationship.status === 'married') {
        s.savings = Math.round(s.savings * 0.55);
        if (s.home) s.home = { value: s.home.value * 0.5, mortgage: s.home.mortgage * 0.5 };
        s.flags.divorced = s.age;
      }
      s.relationship = { status: 'separated', quality: 0, years: 0 };
      s.flags.breakup = s.age;
    },
    followUps: [{ id: 'loneliness', factor: 1.5, years: 3 }, { id: 'major-growth', factor: 1.6, years: 4 }, { id: 'identity-shift', factor: 1.4, years: 3 }],
  },
  {
    id: 'content-single',
    label: 'being at peace alone',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [32, 95],
    attributes: ['steadiness', 'curiosity'],
    photo: ['solitude-lake', 'portrait-arch', 'lake-cabin'],
    once: true,
    eligible: (s) => single(s) && s.social > 40 && s.mood > 50,
    weight: (s) => 0.04 + t(s.traits.steadiness) * 0.03,
    text: () => ({ title: 'Makes peace with being single', detail: 'A full life of friends, work and quiet mornings. Not a waiting room.' }),
    effects: { stats: { mood: 8, stress: -4, approval: -4 } },
    followUps: [{ id: 'fall-in-love', factor: 0.6, years: 10 }, { id: 'loneliness', factor: 0.5, years: 10 }],
  },
  {
    id: 'late-parenthood',
    label: 'a family later in life',
    category: 'family',
    domain: 'family',
    magnitude: 'major',
    tone: 'positive',
    origin: 'random',
    ages: [38, 52],
    attributes: ['empathy', 'attachment'],
    photo: ['family-embrace'],
    once: true,
    eligible: (s) => s.children === 0 && (together(s) || s.traits.empathy > 65),
    weight: (s) => 0.008 + t(s.traits.empathy) * 0.006 + t(s.traits.attachment) * 0.004,
    text: (s) =>
      together(s)
        ? { title: 'Starts a family later in life', detail: 'After years of assuming it would not happen, a child arrives. Everything is rearranged, gladly.' }
        : { title: 'Adopts a child', detail: 'Two years of assessments, then a phone call. They become a parent on a Tuesday afternoon.' },
    effects: { stats: { mood: 10, stress: 8, family: 10, empathy: 4 } },
    apply: ({ state: s }) => {
      s.children = 1;
      s.flags.firstChild ??= s.age;
      s.flags.lastChild = s.age;
      s.flags.lateParent = s.age;
    },
  },
];
