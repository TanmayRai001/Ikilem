import type { CoreValue } from '../../types';
import type { LifeEventDef } from '../types';
import { setTrack, titleFor } from '../../careers';
import { employed, recent, t } from './helpers';

const VALUE_WORDS: Record<CoreValue, string> = {
  security: 'stability and a safety margin',
  achievement: 'mastery and doing something that matters',
  connection: 'the people around them',
  freedom: 'owning their time and their choices',
};

/**
 * Family expectations, identity and values. Expectations are a pressure, not
 * a verdict: some characters live up to them and make the life their own,
 * some spend years in a borrowed life, some break away. All are possible.
 */
export const IDENTITY_EVENTS: LifeEventDef[] = [
  {
    id: 'parental-pressure',
    label: 'family pressure',
    category: 'family',
    domain: 'family',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'circumstance',
    ages: [15, 36],
    attributes: ['approval', 'attachment'],
    photo: ['portrait-gaze', 'lake-cabin'],
    cooldown: 3,
    eligible: (s) => s.expectation > 30,
    weight: (s) => 0.04 + s.expectation * 0.0012,
    text: (s) => ({
      title: 'Their mother’s expectations',
      detail: s.age < 22 ? 'Every phone call returns to the same question: when will they do something serious?' : 'A cousin’s promotion is mentioned at dinner, pointedly, three times.',
    }),
    effects: { stats: { stress: 6, expectation: 4 } },
    response: {
      prompt: 'How do they respond to the pressure?',
      ask: false,
      options: [
        {
          id: 'comply',
          label: 'Try harder to meet it',
          summary: 'Promise to do better and mean it.',
          headline: 'Promises to try harder',
          affinity: (s) => s.traits.approval + s.traits.attachment * 0.5,
          effects: { stats: { expectation: 6, approval: 2 } },
        },
        {
          id: 'push-back',
          label: 'Push back',
          summary: 'Say, gently or not, that it is their life.',
          headline: 'Pushes back',
          affinity: (s) => (100 - s.traits.approval) + s.traits.confidence * 0.5,
          effects: { stats: { expectation: -10, family: -5, confidence: 3 } },
        },
      ],
    },
  },
  {
    id: 'break-with-expectations',
    label: 'breaking with family plans',
    category: 'family',
    domain: 'growth',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [18, 40],
    attributes: ['approval', 'risk', 'curiosity'],
    photo: ['fog-road', 'portrait-jacket'],
    once: true,
    eligible: (s) => s.expectation > 40 && s.flags.ownPath === undefined,
    weight: (s) => 0.008 + (100 - s.traits.approval) * 0.0003 + t(s.traits.curiosity) * 0.006 + t(s.traits.risk) * 0.004 + (s.satisfaction < 45 ? 0.01 : 0),
    text: () => ({ title: 'Breaks with their family’s plans', detail: 'They tell their parents the life everyone assumed is not the one they want. The silence afterwards lasts months.' }),
    effects: { stats: { family: [-18, -10], motivation: 12, expectation: -35, confidence: 5, approval: -6, stress: 6 } },
    apply: ({ state: s }) => {
      s.flags.ownPath = s.age;
    },
    followUps: [{ id: 'family-acceptance', factor: 3, years: 6 }, { id: 'career-change', factor: 1.6, years: 4 }, { id: 'estrangement', factor: 1.5, years: 3 }],
  },
  {
    id: 'family-acceptance',
    label: 'family acceptance',
    category: 'family',
    domain: 'family',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [19, 80],
    attributes: ['empathy', 'attachment'],
    photo: ['family-embrace', 'relationship-together'],
    once: true,
    eligible: (s) => s.flags.ownPath !== undefined && s.family < 70,
    weight: () => 0.04,
    text: () => ({ title: 'Their parents come round', detail: 'Their father asks, for the first time, to see what they actually do. Their mother cries at the end of it.' }),
    effects: { stats: { family: [10, 16], mood: 8, expectation: -10 } },
  },
  {
    id: 'whose-ambition',
    label: 'questioning whose ambition it was',
    category: 'personal',
    domain: 'growth',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [32, 62],
    attributes: ['curiosity', 'approval'],
    photo: ['portrait-arch', 'city-rain', 'solitude-summit'],
    once: true,
    eligible: (s) => s.flags.livingExpectations !== undefined && s.flags.ownPath === undefined && employed(s),
    weight: (s) => 0.025 + t(s.traits.curiosity) * 0.02 + Math.max(0, 55 - s.satisfaction) * 0.0012 + (100 - s.traits.approval) * 0.0002,
    text: (s) => ({
      title: 'Asks whose ambition it ever was',
      detail: `${s.age - (s.flags.livingExpectations ?? s.age)} years into the career their mother wanted for them, ${s.level >= 5 ? 'a promotion arrives and feels like nothing' : 'a quiet Sunday leaves them asking what any of it is for'}.`,
    }),
    effects: { stats: { motivation: -10, mood: -4 } },
    response: {
      prompt: 'They have built the life their family wanted. Is it theirs?',
      ask: true,
      options: [
        {
          id: 'own-it',
          label: 'Make this life their own',
          summary: 'Keep the career, change why they do it.',
          headline: 'Decides to make this life their own',
          affinity: (s) => s.traits.attachment + s.level * 6 + s.children * 15,
          effects: { stats: { expectation: -30, motivation: 10, satisfaction: 10 } },
          apply: ({ state: s }) => {
            s.flags.ownPath = s.age;
          },
        },
        {
          id: 'start-again',
          label: 'Start again on their own terms',
          summary: 'Leave the career for something chosen.',
          headline: 'Leaves to start again on their own terms',
          affinity: (s) => s.traits.curiosity + s.traits.risk + (100 - s.traits.approval) * 0.5,
          effects: { stats: { expectation: -40, motivation: 18, satisfaction: 20, family: -8, growth: 8 } },
          apply: ({ state: s }) => {
            s.flags.ownPath = s.age;
            s.flags.priorLevel = s.level;
            setTrack(s, 'creative', 1);
            s.title = titleFor(s);
          },
          followUps: [{ id: 'family-acceptance', factor: 2, years: 6 }],
        },
      ],
    },
  },
  {
    id: 'expectations-met',
    label: 'making their parents proud',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'circumstance',
    ages: [28, 65],
    attributes: ['approval', 'ambition'],
    photo: ['work-suit', 'relationship-together'],
    once: true,
    eligible: (s) => s.flags.livingExpectations !== undefined && s.level >= 6 && s.expectation > 20,
    weight: () => 0.15,
    text: () => ({ title: 'Makes their mother proud', detail: 'At a family dinner she introduces them by their job title, twice. They are surprised how much it means.' }),
    effects: { stats: { family: 10, mood: 8, approval: 3 } },
  },
  {
    id: 'identity-shift',
    label: 'a change in who they are',
    category: 'personal',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [24, 85],
    attributes: ['curiosity', 'steadiness'],
    photo: ['portrait-arch', 'mist-pines', 'sea-of-clouds'],
    cooldown: 10,
    eligible: (s) =>
      recent(s, 'breakup', 3) || recent(s, 'divorced', 3) || recent(s, 'support', 3) || recent(s, 'crisis', 4) || recent(s, 'ev:bereavement', 3) || recent(s, 'ownPath', 3) || recent(s, 'disability', 4) || s.traits.curiosity > 70,
    weight: (s) => 0.02 + t(s.traits.curiosity) * 0.015,
    text: (s) => ({ title: 'Comes to see themselves differently', detail: `What they want from life shifts. They care less about what they used to chase, more about ${VALUE_WORDS[s.value]}.` }),
    apply: ({ state: s }, r) => {
      const options = (['security', 'achievement', 'connection', 'freedom'] as CoreValue[]).filter((v) => v !== s.value);
      s.value = r.weighted(
        options.map((v) => ({
          value: v,
          weight: v === 'connection' ? 30 + s.traits.empathy * 0.5 : v === 'freedom' ? 25 + s.traits.curiosity * 0.4 : v === 'security' ? 20 + (100 - s.traits.risk) * 0.3 : 20 + s.traits.ambition * 0.4,
        })),
      );
      s.flags.identityShift = s.age;
    },
    effects: { stats: { growth: [6, 10], approval: -4 } },
    followUps: [{ id: 'career-change', factor: 1.4, years: 3 }, { id: 'leave-long-term', factor: 1.4, years: 3 }],
  },
  {
    id: 'estrangement',
    label: 'estrangement',
    category: 'family',
    domain: 'family',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [18, 85],
    attributes: ['attachment', 'empathy'],
    photo: ['solitude-house', 'fog-forest'],
    once: true,
    eligible: (s) => s.family < 30,
    weight: (s) => 0.02 + Math.max(0, 25 - s.family) * 0.002 + (recent(s, 'ev:family-disagreement', 3) ? 0.03 : 0),
    text: () => ({ title: 'Estranged from their family', detail: 'After one argument too many, the calls stop. Birthdays pass in silence on both sides.' }),
    effects: { stats: { family: -15, mood: -8, attachment: -10 } },
    apply: ({ state: s }) => {
      s.flags.estranged = s.age;
    },
    followUps: [{ id: 'family-reconciliation', factor: 1.6, years: 12 }],
  },
  {
    id: 'inheritance-dispute',
    label: 'an inheritance dispute',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [35, 90],
    attributes: ['empathy'],
    photo: ['architecture-towers', 'solitude-house'],
    once: true,
    eligible: (s) => recent(s, 'ev:bereavement', 2),
    weight: () => 0.12,
    text: () => ({ title: 'An inheritance divides the family', detail: 'The will is not what anyone expected. Siblings who were close stop speaking through anyone but lawyers.' }),
    effects: { stats: { family: [-20, -10], stress: 12, mood: -6 }, savings: [-8000, -1000] },
    response: {
      prompt: 'How do they handle the dispute?',
      ask: false,
      options: [
        {
          id: 'concede',
          label: 'Let it go',
          summary: 'Keep the family, lose the money.',
          headline: 'Lets the money go to keep the peace',
          affinity: (s) => s.traits.empathy + s.traits.attachment * 0.5,
          effects: { stats: { family: 8, stress: -6 } },
        },
        {
          id: 'fight',
          label: 'Fight for their share',
          summary: 'Contest the will.',
          headline: 'Contests the will',
          affinity: (s) => (100 - s.traits.empathy) + s.traits.confidence * 0.5,
          effects: { savings: [-10000, 40000], stats: { family: -8 } },
          followUps: [{ id: 'estrangement', factor: 2, years: 3 }],
        },
      ],
    },
  },
];
