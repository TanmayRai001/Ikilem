import { clamp } from '../../math';
import { setTrack } from '../../careers';
import type { LifeEventDef, Scenario } from '../types';
import { option, t, together } from './helpers';
import { RETURNS_V8 } from './returns-v8';

/**
 * Library v7: archetypes that can come back later in life, with new
 * circumstances. Each return scenario is only eligible once the archetype has
 * already happened (so first occurrences, and the draws behind them, are
 * unchanged), and carries `since: 7` so older simulations never see it.
 * Dilemmas stay keyed `archetype@age`: the second time has its own age.
 */
export const RECURS_FROM = 7;

const before = (id: string) => (s: { history: { count: Record<string, number> } }) => (s.history.count[id] ?? 0) > 0;

export interface Return {
  /** Years before the archetype can come back. */
  cooldown: number;
  scenarios: Scenario[];
}

export const RETURNS: Record<string, Return> = {
  'career-pivot': {
    cooldown: 10,
    scenarios: [
      {
        id: 'second-door',
        since: RECURS_FROM,
        when: (s, c) => before('career-pivot')(s) && s.age >= 35 && c.libraryVersion >= RECURS_FROM,
        text: (s, _c, cast) => ({
          title: s.flags.pivoted !== undefined ? 'The new field wants them to change again' : 'Another invitation arrives, years after the first',
          detail:
            s.flags.pivoted !== undefined
              ? `${cast.person('mentor')} is moving on and asks them to take over the part of the work they like least, or leave it behind.`
              : `${cast.person('mentor')} remembers the offer they turned down and has a new one. This time they have more to lose and more to draw on.`,
        }),
        dilemma: {
          shape: 'reinvent-again',
          prompt: 'Do they change course a second time?',
          options: [
            option({ id: 'leap', label: 'Make the second leap', summary: 'Start over, knowing what starting over costs.', possibilities: ['A life that fits better', 'Another pay cut'], affinity: (s) => t(s.traits.curiosity) * 60 + (100 - s.satisfaction) * 0.5 - s.children * 8, apply: (ctx) => { const s = ctx.state; s.flags.pivoted = s.age; setTrack(s, 'employee', Math.max(1, s.level - 1)); s.satisfaction = clamp(s.satisfaction + 14); s.growth = clamp(s.growth + 8); } }),
            option({ id: 'reshape', label: 'Ask to reshape the job they have', summary: 'Keep the ground, change the work.', possibilities: ['More of what they love', 'A compromise nobody is happy with'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.discipline) * 30, effects: { stats: { satisfaction: 8, stress: 3, growth: 4 } } }),
            option({ id: 'stay', label: 'Stay where they are', summary: 'They have built something here.', possibilities: ['Stability', 'Wondering about it later'], affinity: (s) => (100 - s.traits.risk) * 0.5 + s.children * 10, effects: { stats: { satisfaction: -2 } } }),
          ],
        },
      },
    ],
  },
  sabbatical: {
    cooldown: 8,
    scenarios: [
      {
        id: 'second-leave',
        since: RECURS_FROM,
        when: (s, c) => before('sabbatical')(s) && c.libraryVersion >= RECURS_FROM,
        text: () => ({ title: 'Another stretch of leave is offered', detail: 'The last one changed how they worked. This time they can plan it, and they know exactly how much it will cost.' }),
        dilemma: {
          shape: 'how-to-spend-time',
          prompt: 'What do they do with it?',
          options: [
            option({ id: 'learn', label: 'Study something unrelated to work', summary: 'A course, a craft, a language.', possibilities: ['A new interest', 'Fees they feel for a while'], affinity: (s) => t(s.traits.curiosity) * 70, effects: { savings: [-9000, -3000], stats: { growth: 10, mood: 6 } } }),
            option({ id: 'rest', label: 'Do very little, on purpose', summary: 'Sleep, walks, no inbox.', possibilities: ['Recovery', 'Restlessness by week five'], affinity: (s) => s.stress * 0.6 + (100 - s.health) * 0.3, effects: { savings: [-6000, -2000], stats: { stress: -16, health: 6, mood: 6 } } }),
            option({ id: 'pass', label: 'Let it pass', summary: 'The timing is wrong again.', possibilities: ['Staying useful', 'A tiredness that builds'], affinity: (s) => t(s.traits.ambition) * 50 + s.children * 8, followUps: [{ id: 'burnout-spiral', factor: 1.4, years: 3 }] }),
          ],
        },
      },
    ],
  },
  'mentor-someone': {
    cooldown: 6,
    scenarios: [
      {
        id: 'old-mentee',
        since: RECURS_FROM,
        when: (s, c) => before('mentor-someone')(s) && c.libraryVersion >= RECURS_FROM,
        text: (_s, _c, cast) => ({ title: 'Someone they once guided comes back with a bigger ask', detail: `${cast.fresh()}, whom they advised years ago, is starting their own company and wants them involved.` }),
        dilemma: {
          shape: 'give-back',
          prompt: 'How involved do they get?',
          options: [
            option({ id: 'advise', label: 'Become a regular adviser', summary: 'A few hours a month, and a stake in the outcome.', possibilities: ['Watching it grow', 'A drain on a busy life'], affinity: (s) => t(s.traits.empathy) * 50 + t(s.traits.ambition) * 30, effects: { stats: { growth: 8, satisfaction: 4, stress: 3 } } }),
            option({ id: 'introduce', label: 'Make introductions and step back', summary: 'The right people, then silence.', possibilities: ['Real help at low cost'], affinity: (s) => t(s.traits.social) * 50, effects: { stats: { social: 4, growth: 3 } } }),
            option({ id: 'wish-well', label: 'Wish them luck and leave it there', summary: 'They have given what they have to give.', possibilities: ['Time kept', 'A door quietly closing'], affinity: (s) => s.stress * 0.4 + (100 - s.traits.empathy) * 0.3, effects: { stats: { social: -2 } } }),
          ],
        },
      },
    ],
  },
  'friend-in-need': {
    cooldown: 6,
    scenarios: [
      {
        id: 'again',
        since: RECURS_FROM,
        when: (s, c) => before('friend-in-need')(s) && c.libraryVersion >= RECURS_FROM,
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} is in trouble again`, detail: `Years after the last time, ${cast.person('friend')} calls late at night. The ask is bigger now, and so is what is at stake between them.` }),
        dilemma: {
          shape: 'help-or-protect',
          prompt: 'Do they step in again?',
          options: [
            option({ id: 'help', label: 'Help, the way they did before', summary: 'Because that is what they are for each other.', possibilities: ['A friendship that holds', 'Being taken for granted'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.attachment) * 20, effects: { savings: -2500, stats: { social: 6, stress: 6 } } }),
            option({ id: 'terms', label: 'Help, with honest limits', summary: 'This time they say what they can and cannot do.', possibilities: ['A steadier friendship', 'Hurt feelings'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.confidence) * 30, effects: { savings: -800, stats: { social: 2, stress: 2 } } }),
            option({ id: 'step-back', label: 'Step back', summary: 'They cannot carry this again.', possibilities: ['Protecting their own life', 'Losing a friend'], affinity: (s) => t(s.traits.independence) * 50 + s.stress * 0.3, effects: { stats: { social: -8, mood: -3 } } }),
          ],
        },
      },
    ],
  },
  'parent-needs-money': {
    cooldown: 6,
    scenarios: [
      {
        id: 'care-costs',
        since: RECURS_FROM,
        when: (s, c) => before('parent-needs-money')(s) && s.age >= 40 && c.libraryVersion >= RECURS_FROM,
        text: (s) => ({ title: 'What their parents need has changed from bills to care', detail: `${s.household.parentsTogether ? 'Their parents' : 'Their mother'} can no longer manage alone. The question is no longer only money.` }),
        dilemma: {
          shape: 'self-or-family',
          prompt: 'How do they make sure their parents are looked after?',
          options: [
            option({ id: 'pay-care', label: 'Pay for care at home', summary: 'Carers, visits, and a bill that does not stop.', possibilities: ['Parents who stay in their home', 'A heavy, open-ended cost'], affinity: (s) => t(s.traits.attachment) * 50 + (s.savings > 30000 ? 30 : 0), effects: { stats: { family: 8, stress: 4 } }, lasting: [{ key: 'expenses', amount: 9000, years: 6 }] }),
            option({ id: 'share', label: 'Share it out with their siblings', summary: 'A rota, a spreadsheet and some hard conversations.', possibilities: ['A load that is shared', 'Old resentments surfacing'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.confidence) * 20, effects: { stats: { family: 4, stress: 5 } } }),
            option({ id: 'move-closer', label: 'Rearrange their own life to be closer', summary: 'Hours, not money.', possibilities: ['Being there', 'Giving up something of their own'], affinity: (s) => t(s.traits.attachment) * 70, effects: { stats: { family: 12, stress: 10, social: -3 } }, apply: (ctx) => { if (together(ctx.state)) ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 4); } }),
          ],
        },
      },
    ],
  },
  'support-relative': { cooldown: 6, scenarios: [] },
};

const RETURNS_BY_VERSION: [number, Record<string, Return>][] = [
  [RECURS_FROM, RETURNS],
  [8, RETURNS_V8],
];

/** Adds recursion and return scenarios to an archetype, if it has any, from the library version they arrived in. */
export function withReturns(def: LifeEventDef): LifeEventDef {
  for (const [version, returns] of RETURNS_BY_VERSION) {
    const r = returns[def.id];
    if (r) return { ...def, recursFrom: version, cooldown: r.cooldown, scenarios: [...(def.scenarios ?? []), ...r.scenarios.map((sc) => ({ ...sc, since: version }))] };
  }
  return def;
}
