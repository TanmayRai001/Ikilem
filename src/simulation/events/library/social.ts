import type { LifeEventDef } from '../types';
import { supportOf } from '../../character';
import { employed, lonely, recent, t, together } from './helpers';
import { setTrack } from '../../careers';

/**
 * Harmful social environments and exploitation. These are told plainly and
 * soberly: as risks with costs, never as glamour, and always with real ways
 * out (support, people who help, leaving).
 */
export const SOCIAL_EVENTS: LifeEventDef[] = [
  {
    id: 'dangerous-circle',
    label: 'a dangerous crowd',
    category: 'unexpected',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [15, 40],
    attributes: ['approval', 'impulsiveness'],
    photo: ['city-night', 'portrait-jacket'],
    once: true,
    eligible: (s) => s.flags.riskyCircle === undefined,
    weight: (s, c) =>
      (0.002 + t(s.traits.approval) * 0.004 + t(s.traits.impulsiveness) * 0.005 + (lonely(s) ? 0.006 : 0) + (s.track === 'between' ? 0.006 : 0) + (s.flags.poverty !== undefined ? 0.008 : 0) + (supportOf(c.profile) === 'distant' ? 0.004 : 0)) *
      (s.age > 28 ? 0.5 : 1),
    text: () => ({ title: 'Falls in with a dangerous crowd', detail: 'New friends offer belonging, easy money and somewhere to be. It takes a while to see what they really want in return.' }),
    effects: { stats: { social: 6, stress: 6, family: -6 } },
    apply: ({ state: s }) => {
      s.flags.riskyCircle = s.age;
    },
    followUps: [{ id: 'criminal-exploitation', factor: 3, years: 4 }, { id: 'legal-trouble', factor: 1.5, years: 4 }],
    factors: (s) => [
      ...(s.traits.approval > 60 ? [{ kind: 'disposition' as const, label: 'A strong need to belong and be approved of' }] : []),
      ...(s.track === 'between' ? [{ kind: 'circumstance' as const, label: 'Out of work, with time and little money' }] : []),
      ...(s.flags.poverty !== undefined ? [{ kind: 'circumstance' as const, label: 'Living in financial hardship' }] : []),
    ],
  },
  {
    id: 'criminal-exploitation',
    label: 'being pressured into crime',
    category: 'unexpected',
    domain: 'relationships',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [15, 45],
    attributes: ['approval', 'empathy', 'steadiness'],
    photo: ['rain-water', 'city-rain'],
    once: true,
    eligible: (s) => s.flags.riskyCircle !== undefined,
    weight: () => 0.12,
    text: () => ({
      title: 'Pressured into crime',
      detail: 'The people they trusted start asking for favours that are clearly illegal. Saying no begins to feel unsafe.',
    }),
    effects: { stats: { stress: 14, mood: -6 } },
    response: {
      prompt: 'They are being pulled into something criminal. What do they do?',
      ask: true,
      options: [
        {
          id: 'go-along',
          label: 'Go along with it',
          summary: 'Keep their place in the group, for now.',
          headline: 'Goes along with it',
          affinity: (s) => s.traits.approval + s.traits.impulsiveness * 0.6 - s.traits.empathy * 0.3,
          effects: { savings: [1000, 5000], stats: { stress: 10, mood: -6 } },
          apply: ({ state: s }) => {
            s.flags.involved = s.age;
          },
          followUps: [{ id: 'legal-trouble', factor: 5, years: 5 }],
        },
        {
          id: 'step-away',
          label: 'Ask for help and step away',
          summary: 'Tell someone, refuse, and accept the cost.',
          headline: 'Asks for help and steps away',
          affinity: (s) => s.traits.empathy * 0.6 + s.traits.attachment * 0.6 + s.traits.steadiness * 0.5,
          effects: { stats: { social: -10, stress: 8, confidence: 4 } },
          apply: ({ state: s }) => {
            s.flags.steppedAway = s.age;
          },
          followUps: [{ id: 'leave-harmful-circle', factor: 6, years: 3 }, { id: 'unexpected-support', factor: 2, years: 2 }],
        },
      ],
    },
  },
  {
    id: 'legal-trouble',
    label: 'legal consequences',
    category: 'unexpected',
    domain: 'money',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [15, 60],
    attributes: ['impulsiveness'],
    photo: ['architecture-towers', 'rain-window'],
    cooldown: 10,
    eligible: (s) => s.flags.riskyCircle !== undefined || s.flags.involved !== undefined,
    weight: (s) => (s.flags.involved !== undefined ? 0.12 : 0.02),
    text: () => ({ title: 'Arrested and convicted', detail: 'A raid, a lawyer they cannot afford and a conviction with a community sentence. The record will follow them for years.' }),
    effects: { savings: [-15000, -4000], stats: { mood: -14, stress: 16, confidence: -6, family: -6 } },
    apply: ({ state: s }) => {
      s.flags.record = s.age;
      if (employed(s)) setTrack(s, 'between', s.level);
    },
    lasting: [{ key: 'mood', amount: -3, years: 2, fade: true }],
    followUps: [{ id: 'leave-harmful-circle', factor: 3, years: 3 }, { id: 'seek-support', factor: 1.5, years: 3 }, { id: 'rebuild', factor: 1.5, years: 6 }],
  },
  {
    id: 'leave-harmful-circle',
    label: 'leaving a harmful circle',
    category: 'unexpected',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'circumstance',
    ages: [15, 60],
    attributes: ['empathy', 'attachment', 'steadiness'],
    photo: ['fog-road', 'sea-of-clouds'],
    once: true,
    eligible: (s) => s.flags.riskyCircle !== undefined,
    weight: (s) =>
      0.06 + t(s.traits.empathy) * 0.04 + t(s.traits.attachment) * 0.03 + (recent(s, 'record', 3) ? 0.1 : 0) + (recent(s, 'support', 3) ? 0.08 : 0) + (s.flags.steppedAway !== undefined ? 0.2 : 0),
    text: (_s, _c, r) => ({
      title: 'Leaves the circle behind',
      detail: r.pick([
        'With help from a youth worker and an old friend, they cut ties and start again. It costs them friendships; it gives them back their future.',
        'They change their number, move across town and take a job nobody there would recognise. Slowly, it holds.',
      ]),
    }),
    effects: { stats: { growth: 10, mood: 8, impulsiveness: -8, risk: -5, approval: -5 } },
    apply: ({ state: s }) => {
      delete s.flags.riskyCircle;
      delete s.flags.involved;
      s.flags.leftCircle = s.age;
    },
  },
  {
    id: 'manipulated',
    label: 'being exploited by someone they trusted',
    category: 'financial',
    domain: 'money',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [18, 95],
    attributes: ['approval', 'empathy', 'luck'],
    photo: ['portrait-silhouette', 'rain-window'],
    cooldown: 12,
    eligible: (s) => s.savings > 3000,
    weight: (s) => 0.006 + t(s.traits.approval) * 0.006 + (lonely(s) ? 0.008 : 0) + (s.age > 70 ? 0.006 : 0),
    text: (s) =>
      lonely(s) || !together(s)
        ? { title: 'Exploited by someone they trusted', detail: 'An online relationship, months of warmth, then an emergency that needs money. Then nothing.' }
        : { title: 'Exploited by someone they trusted', detail: 'A friend talks them into a loan for a business that never existed.' },
    effects: { savingsPct: [-0.5, -0.15], stats: { confidence: -6, mood: -8, approval: -4 } },
  },
];
