import { clamp } from '../../math';
import { fulfilment, AMBITION_LABEL } from '../../ambitions';
import { netWorthOf } from '../../state';
import { setTrack } from '../../careers';
import type { LifeEventDef } from '../types';
import type { AmbitionId, LifeState } from '../../types';
import { option, t } from './helpers';

/**
 * Situations that arise from ambitions and from the world around them
 * (library v5+). An ambition that has mattered for a long time and stayed out
 * of reach eventually forces a question; regional change reaches their door.
 */
const unmet = (s: LifeState): AmbitionId | undefined => {
  const nw = netWorthOf(s);
  const ranked = (Object.entries(s.ambitions) as [AmbitionId, number][]).sort((a, b) => b[1] - a[1]);
  const hit = ranked.slice(0, 2).find(([id, v]) => v >= 70 && fulfilment(id, s, nw) < 20);
  return hit?.[0];
};
const shift = (s: LifeState, id: AmbitionId, d: number) => {
  s.ambitions[id] = clamp((s.ambitions[id] ?? 30) + d);
};

export const AMBITION_SCENARIOS: LifeEventDef[] = [
  {
    id: 'ambition-reckoning',
    label: 'a reckoning with an unmet ambition',
    category: 'personal',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [22, 75],
    attributes: ['ambition', 'curiosity'],
    photo: ['portrait-silhouette', 'fog-road', 'solitude-summit'],
    repeatable: true,
    cooldown: 8,
    eligible: (s, c) => c.coherent && !!unmet(s),
    weight: () => 0.015,
    scenarios: [
      {
        id: 'travel',
        when: (s) => unmet(s) === 'travel',
        text: (s) => ({ title: 'The world is still out there', detail: `At ${s.age} they have barely left the country. A colleague’s postcard sits on their desk for a month.` }),
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'Do they finally go?',
          options: [
            option({ id: 'go', label: 'Take a long journey', summary: 'Months away, savings spent.', possibilities: ['A changed outlook', 'Coming back to an uncertain job'], affinity: (s) => t(s.traits.curiosity) * 70, effects: { savings: [-14000, -5000], stats: { growth: 10, mood: 8 } }, apply: (ctx) => { const s = ctx.state; s.flags.gapYear ??= s.age; shift(s, 'travel', -25); } }),
            option({ id: 'small', label: 'Plan one trip a year instead', summary: 'Smaller doses of the world.', possibilities: ['Something to look forward to'], affinity: (s) => t(s.traits.discipline) * 50, effects: { savings: -3000, stats: { mood: 4 } }, apply: (ctx) => shift(ctx.state, 'travel', -10) }),
            option({ id: 'release', label: 'Let the dream go', summary: 'Their life is here.', possibilities: ['Peace', 'A quiet ache'], affinity: (s) => s.children * 20 + (100 - s.traits.risk) * 0.4, apply: (ctx) => { shift(ctx.state, 'travel', -30); shift(ctx.state, 'stability', 6); } }),
          ],
        },
      },
      {
        id: 'recognition',
        when: (s) => unmet(s) === 'recognition',
        text: () => ({ title: 'Invisible at work', detail: 'Years of good work and nobody outside their team knows their name. Someone half as capable has just been profiled in the trade press.' }),
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'What do they do about wanting to be seen?',
          options: [
            option({ id: 'visible', label: 'Make their work visible', summary: 'Talks, articles, putting their hand up.', possibilities: ['Recognition', 'Feeling exposed'], affinity: (s) => t(s.traits.confidence) * 60, effects: { stats: { confidence: 5, stress: 4 } }, apply: (ctx) => { ctx.state.flags.recognised ??= ctx.state.age; shift(ctx.state, 'recognition', -15); } }),
            option({ id: 'redefine', label: 'Decide the work itself is enough', summary: 'Measure success differently.', possibilities: ['Contentment', 'Doubt'], affinity: (s) => t(s.traits.steadiness) * 60, apply: (ctx) => { shift(ctx.state, 'recognition', -25); shift(ctx.state, 'fulfilment', 8); } }),
          ],
        },
      },
      {
        id: 'helping',
        when: (s) => unmet(s) === 'helping-others',
        text: () => ({ title: 'A job that helps nobody', detail: 'They are good at their work, and it does not help anyone they can picture. A charity near home is looking for people.' }),
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'How do they make room for helping others?',
          options: [
            option({ id: 'switch', label: 'Move into work that helps people', summary: 'Less money, more meaning.', possibilities: ['Purpose', 'Financial strain'], affinity: (s) => t(s.traits.empathy) * 70 - s.children * 10, when: (s) => s.track === 'employee' || s.track === 'entry', apply: (ctx) => { const s = ctx.state; setTrack(s, 'employee', Math.max(1, s.level - 2)); s.satisfaction = clamp(s.satisfaction + 15); shift(s, 'helping-others', -20); } }),
            option({ id: 'volunteer', label: 'Volunteer every weekend', summary: 'Help alongside the day job.', possibilities: ['A community', 'Less rest'], affinity: (s) => t(s.traits.empathy) * 50 + t(s.traits.discipline) * 20, effects: { stats: { growth: 6, social: 5, stress: 3 } }, apply: (ctx) => shift(ctx.state, 'helping-others', -12) }),
          ],
        },
      },
      {
        id: 'independence',
        when: (s) => unmet(s) === 'financial-independence',
        text: (s) => ({ title: 'Doing the sums', detail: `A spreadsheet one Sunday shows it plainly: at this rate they will be working until ${Math.min(80, s.age + 30)}.` }),
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'How do they respond to the numbers?',
          options: [
            option({ id: 'frugal', label: 'Cut back hard and invest the difference', summary: 'A smaller life now for freedom later.', possibilities: ['Real savings', 'Joyless years'], affinity: (s) => t(s.traits.thrift) * 70, effects: { stats: { thrift: 8, mood: -3 } }, lasting: [{ key: 'expenses', amount: -4000, years: 8 }] }),
            option({ id: 'side', label: 'Start something on the side', summary: 'Evenings building a second income.', possibilities: ['Extra income', 'Exhaustion'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.risk) * 30, effects: { stats: { stress: 6, growth: 4 } }, followUps: [{ id: 'startup-invitation', factor: 2, years: 3 }] }),
            option({ id: 'accept', label: 'Accept a working life', summary: 'Enough is enough.', possibilities: ['Peace with money'], affinity: (s) => t(s.traits.steadiness) * 50, apply: (ctx) => shift(ctx.state, 'financial-independence', -25) }),
          ],
        },
      },
      {
        id: 'love',
        when: (s) => unmet(s) === 'love',
        text: (s) => ({ title: 'Ready for someone', detail: `At ${s.age}, they admit to themselves that they are lonely, and that they want to share a life.` }),
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'Do they look for love, or make peace with solitude?',
          options: [
            option({ id: 'open', label: 'Put themselves out there', summary: 'Say yes to every invitation; try the apps.', possibilities: ['Meeting someone', 'Bruising dates'], affinity: (s) => t(s.traits.social) * 50 + t(s.traits.attachment) * 40, followUps: [{ id: 'fall-in-love', factor: 3, years: 3 }], effects: { stats: { social: 6 } } }),
            option({ id: 'self', label: 'Build a full life on their own', summary: 'Friends, purpose, solitude chosen rather than suffered.', possibilities: ['Contentment', 'Wondering'], affinity: (s) => t(s.traits.independence) * 60, apply: (ctx) => { shift(ctx.state, 'love', -20); shift(ctx.state, 'fulfilment', 6); }, followUps: [{ id: 'content-single', factor: 2.5, years: 4 }] }),
          ],
        },
      },
      {
        id: 'approval',
        when: (s) => unmet(s) === 'family-approval',
        text: () => ({ title: 'Still waiting for their parents to be proud', detail: 'Another family gathering, another polite silence about their life.' }),
        dilemma: {
          shape: 'expectations',
          prompt: 'How long do they keep waiting?',
          options: [
            option({ id: 'talk', label: 'Tell their parents how it feels', summary: 'One honest conversation.', possibilities: ['Understanding', 'Defensiveness'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.empathy) * 30, effects: { stats: { family: [-4, 10], stress: 3 } }, followUps: [{ id: 'family-acceptance', factor: 2.5, years: 4 }] }),
            option({ id: 'let-go', label: 'Stop needing their approval', summary: 'Live by their own measure.', possibilities: ['Freedom', 'Distance'], affinity: (s) => t(s.traits.independence) * 60, apply: (ctx) => { shift(ctx.state, 'family-approval', -30); shift(ctx.state, 'freedom', 6); ctx.state.expectation = clamp(ctx.state.expectation - 15); } }),
          ],
        },
      },
      {
        id: 'general',
        text: (s) => { const id = unmet(s)!; return { title: `${AMBITION_LABEL[id]}, still out of reach`, detail: `For years ${AMBITION_LABEL[id].toLowerCase()} has mattered more than almost anything, and life has kept it at a distance.` }; },
        dilemma: {
          shape: 'pursue-or-release',
          prompt: 'Do they change course, or change what they want?',
          options: [
            option({ id: 'pursue', label: 'Rearrange their life around it', summary: 'Make it the priority.', possibilities: ['Getting closer', 'Costs elsewhere'], affinity: (s) => t(s.traits.ambition) * 60, effects: { stats: { motivation: 10, stress: 5 } } }),
            option({ id: 'release', label: 'Let it matter less', summary: 'Find what life is actually offering.', possibilities: ['Peace', 'Regret'], affinity: (s) => t(s.traits.steadiness) * 60, apply: (ctx) => { const id = unmet(ctx.state); if (id) shift(ctx.state, id, -25); shift(ctx.state, 'fulfilment', 5); } }),
          ],
        },
      },
    ],
  },

  {
    id: 'regional-change',
    label: 'a change in their region',
    category: 'unexpected',
    domain: 'place',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'external',
    ages: [16, 80],
    attributes: ['curiosity', 'attachment'],
    photo: ['city-avenue', 'architecture-towers', 'fog-road'],
    eligible: (s, c) => c.coherent && !!c.year.regional && s.location === 'home',
    weight: () => 0.75,
    scenarios: [
      {
        id: 'opportunity',
        when: (_s, c) => c.year.regional?.tone === 'positive',
        text: (_s, c) => ({ title: c.year.regional!.title, detail: 'New jobs, new people and new money arrive close to home.' }),
        dilemma: {
          shape: 'seize-or-ignore',
          prompt: 'Do they ride the change?',
          options: [
            option({ id: 'seize', label: 'Retrain or apply for the new jobs', summary: 'Get in early.', possibilities: ['A better job close to home', 'A crowded field'], affinity: (s) => t(s.traits.curiosity) * 50 + t(s.traits.ambition) * 40, effects: { stats: { motivation: 6, growth: 5 } }, apply: (ctx, r) => { const s = ctx.state; if ((s.track === 'between' || s.track === 'entry') && r.chance(0.55)) setTrack(s, 'employee', s.level + 1); } }),
            option({ id: 'carry-on', label: 'Carry on as before', summary: 'Not everything has to change.', possibilities: ['Stability', 'Watching others benefit'], affinity: (s) => (100 - s.traits.curiosity) * 0.6, effects: { stats: { stress: -2 } } }),
          ],
        },
      },
      {
        id: 'decline',
        when: (_s, c) => c.year.regional?.tone === 'negative',
        text: (_s, c) => ({ title: c.year.regional!.title, detail: 'Friends start talking about leaving. Shops close. The place they know is changing under them.' }),
        dilemma: {
          shape: 'leave-or-stay',
          prompt: 'Do they stay or move on?',
          options: [
            option({ id: 'move', label: 'Move somewhere with more future', summary: 'Start again in a bigger place.', possibilities: ['Better prospects', 'Leaving roots behind'], affinity: (s) => t(s.traits.curiosity) * 50 + t(s.traits.independence) * 40 - s.family * 0.3, effects: { savings: -4000, stats: { social: -8, family: -6, growth: 6 } }, apply: (ctx) => { ctx.state.flags.relocated = ctx.state.age; } }),
            option({ id: 'stay', label: 'Stay and help hold the place together', summary: 'Community, at a cost.', possibilities: ['Belonging', 'Fewer opportunities'], affinity: (s) => t(s.traits.attachment) * 60 + s.family * 0.3, effects: { stats: { social: 4, family: 4 } }, lasting: [{ key: 'stress', amount: 1.5, years: 3 }] }),
          ],
        },
      },
    ],
  },
];
