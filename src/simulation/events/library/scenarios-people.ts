import { clamp } from '../../math';
import { setTrack, titleFor } from '../../careers';
import type { SimContext } from '../../context';
import type { LifeEventDef } from '../types';
import type { LifeState, Npc } from '../../types';
import { k$, option, t, working } from './helpers';

/**
 * People who come back. These archetypes draw on the persistent cast: the
 * childhood friend who returns with a business idea, the sibling who steps in,
 * the old mentor who remembers them. They only exist in library v5+.
 */
const gap = (s: LifeState, n: Npc) => s.age - n.lastSeen;
const oldFriend = (s: LifeState) => (n: Npc) => n.roles.some((r) => r === 'friend' || r === 'acquaintance' || r === 'colleague') && gap(s, n) >= 8 && n.closeness >= 15 && n.status !== 'estranged';
const pastMentor = (s: LifeState) => (n: Npc) => n.roles.some((r) => r === 'mentor' || r === 'boss') && gap(s, n) >= 5 && n.closeness >= 30;
const dormantWhere = (s: LifeState, test: (n: Npc) => boolean) => {
  const active = new Set(Object.values(s.people));
  return Object.values(s.npcs).some((n) => !active.has(n.name) && n.status !== 'lost' && test(n));
};
const sibling = (s: LifeState) => (s.people.sibling ? s.npcs[s.people.sibling] : undefined);
const struggling = (s: LifeState) => s.mood < 45 || s.debt > 20000 || s.health < 55 || s.track === 'between';
const coherent = (c: SimContext) => c.coherent;

export const PEOPLE_SCENARIOS: LifeEventDef[] = [
  {
    id: 'old-friend-returns',
    label: 'an old friend returning',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [24, 80],
    attributes: ['social', 'attachment'],
    photo: ['relationship-friends', 'everyday-coffee', 'portrait-gaze'],
    repeatable: true,
    cooldown: 8,
    eligible: (s, c) => coherent(c) && dormantWhere(s, oldFriend(s)),
    weight: (s) => 0.025 + t(s.traits.social) * 0.01 + (s.social < 40 ? 0.015 : 0),
    scenarios: [
      {
        id: 'business-idea',
        when: (s) => working(s) && s.age < 62 && s.track !== 'founder',
        text: (s, _c, cast) => {
          const f = cast.reunite(oldFriend(s), 'cofounder')!;
          const n = s.npcs[f];
          return { title: `${f} is back, with a plan`, detail: `${s.age - n.metAge} years after they first met, ${f}, who ${n.background}, calls out of the blue. They want to build something, and they want to build it together.` };
        },
        dilemma: {
          shape: 'leap-with-someone',
          prompt: (_s, _c, cast) => `Do they go into business with ${cast.person('cofounder')}?`,
          options: [
            option({ id: 'partner', label: 'Become partners', summary: 'Old trust, new risk.', possibilities: ['A company built on friendship', 'A friendship tested by money'], affinity: (s) => t(s.traits.risk) * 50 + t(s.traits.attachment) * 40, apply: (ctx, _r, c, cast) => { const s = ctx.state; const f = cast.person('cofounder'); s.flags.priorLevel = s.level; const invested = Math.round(s.savings * 0.4); s.savings -= invested; setTrack(s, 'founder', 1); s.venture = { stage: 'early', years: 0, value: 50000 + invested }; s.title = titleFor(s); s.npcs[f].trust = clamp(s.npcs[f].trust + 10); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.55, title: `Founds a company with ${f}`, detail: `They put in ${k$(invested)}. ${f} brings the idea and the nerve.`, people: [f] }); } }),
            option({ id: 'advise', label: 'Offer advice, not money', summary: 'Help without staking their life on it.', possibilities: ['A friendship renewed', 'Watching it succeed without them'], affinity: (s) => t(s.traits.empathy) * 40 + (100 - s.traits.risk) * 0.4, effects: { stats: { social: 5 } }, apply: (ctx, _r, _c, cast) => { const s = ctx.state; const f = cast.person('cofounder'); delete s.people.cofounder; s.people.friend ??= f; } }),
            option({ id: 'decline', label: 'Decline, kindly', summary: 'Too much has changed.', possibilities: ['Distance again'], affinity: (s) => (100 - s.traits.risk) * 0.5 + s.children * 10, effects: { stats: { stress: -1 } }, apply: (ctx, _r, _c, cast) => { const s = ctx.state; const f = cast.person('cofounder'); delete s.people.cofounder; s.npcs[f].closeness = clamp(s.npcs[f].closeness - 6); } }),
          ],
        },
      },
      {
        id: 'reconnect',
        text: (s, _c, cast) => {
          const f = cast.reunite(oldFriend(s), 'friend')!;
          const n = s.npcs[f];
          return { title: `${f} gets back in touch`, detail: `A message from ${f}, last seen ${gap(s, n) > 20 ? 'half a lifetime ago' : `${gap(s, n)} years ago`}. They ${n.circumstances}. Dinner turns into a weekly call.` };
        },
        effects: { stats: { social: 6, mood: 5 } },
        followUps: [{ id: 'loneliness', factor: 0.6, years: 4 }],
      },
      {
        id: 'old-friend-in-crisis',
        text: (s, _c, cast) => {
          const f = cast.reunite(oldFriend(s), 'friend')!;
          return { title: `${f} turns up needing help`, detail: `${f}, a friend from years ago, has lost everything: job, flat, marriage. They have nobody else to ask.` };
        },
        dilemma: {
          shape: 'help-or-protect',
          prompt: (_s, _c, cast) => `How much do they owe ${cast.person('friend')}?`,
          options: [
            option({ id: 'take-in', label: 'Take them in until they are back on their feet', summary: 'A spare room and patience.', possibilities: ['A friend for life', 'An open-ended guest'], affinity: (s) => t(s.traits.empathy) * 70, effects: { stats: { social: 8, stress: 6 } }, apply: (ctx, _r, _c, cast) => { const n = ctx.state.npcs[cast.person('friend')]; n.trust = clamp(n.trust + 15); n.closeness = clamp(n.closeness + 12); } }),
            option({ id: 'connect', label: 'Help them find support and work', summary: 'Phone calls, introductions, a reference.', possibilities: ['Getting them moving again'], affinity: (s) => t(s.traits.social) * 50 + t(s.traits.discipline) * 30, effects: { stats: { social: 4 } } }),
            option({ id: 'step-back', label: 'Say they cannot help', summary: 'They have their own life to hold together.', possibilities: ['Guilt', 'A friendship ending'], affinity: (s) => s.stress * 0.5 + (100 - s.traits.empathy) * 0.4, effects: { stats: { stress: 2 } }, apply: (ctx, _r, _c, cast) => { const s = ctx.state; const n = s.npcs[cast.person('friend')]; n.closeness = clamp(n.closeness - 20); delete s.people.friend; } }),
          ],
        },
      },
    ],
  },

  {
    id: 'sibling-steps-in',
    label: 'a sibling stepping in',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'circumstance',
    ages: [18, 80],
    attributes: ['attachment'],
    photo: ['family-embrace', 'hands-reach'],
    cooldown: 10,
    repeatable: true,
    eligible: (s, c) => coherent(c) && !!sibling(s) && sibling(s)!.closeness > 40 && struggling(s),
    weight: (s) => 0.05 + (sibling(s)!.personality.warmth / 100) * 0.06,
    scenarios: [
      {
        id: 'money',
        when: (s) => s.debt > 20000 || s.track === 'between',
        text: (_s, _c, cast) => { const b = cast.person('sibling'); return { title: `${b} quietly pays their rent`, detail: `They find out by accident. ${b} has been covering the rent for two months and did not want them to know.` }; },
        effects: { savings: [3000, 12000], stats: { stress: -8, family: 8 } },
      },
      {
        id: 'presence',
        text: (_s, _c, cast) => { const b = cast.person('sibling'); return { title: `${b} moves in for a month`, detail: `${b} arrives with a suitcase and does not leave until things are better: shopping, cooking, sitting with them in silence.` }; },
        effects: { stats: { mood: 10, stress: -8, family: 10 } },
        followUps: [{ id: 'rebuild', factor: 1.8, years: 3 }],
      },
    ],
  },

  {
    id: 'mentor-returns',
    label: 'an old mentor returning',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [28, 66],
    attributes: ['social', 'luck'],
    photo: ['portrait-arch', 'work-suit'],
    once: true,
    eligible: (s, c) => coherent(c) && (working(s) || s.track === 'between') && dormantWhere(s, pastMentor(s)),
    weight: () => 0.03,
    scenarios: [
      {
        id: 'job-offer',
        text: (s, _c, cast) => { const m = cast.reunite(pastMentor(s), 'mentor')!; return { title: `${m} remembers them`, detail: `${m}, who ${s.npcs[m].background}, is building a new team, and the first name on the list is theirs.` }; },
        dilemma: {
          shape: 'loyalty-or-opportunity',
          prompt: (_s, _c, cast) => `Do they follow ${cast.person('mentor')}?`,
          options: [
            option({ id: 'follow', label: 'Join the new team', summary: 'Familiar faith, unfamiliar company.', possibilities: ['A step up', 'Living in their shadow'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.approval) * 30, apply: (ctx, _r, c, cast) => { const s = ctx.state; const m = cast.person('mentor'); setTrack(s, 'employee', s.level + 1); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.45, title: `Joins ${m}'s new team`, detail: `${m} gives them more responsibility than anyone ever has.`, people: [m] }); } }),
            option({ id: 'stay', label: 'Thank them and stay', summary: 'Their own path now.', possibilities: ['Independence', 'A road not taken'], affinity: (s) => t(s.traits.independence) * 60, effects: { stats: { confidence: 3 } }, followUps: [{ id: 'road-not-taken', factor: 1.3, years: 6 }] }),
          ],
        },
      },
      {
        id: 'advice-in-crisis',
        when: (s) => s.track === 'between' || s.stress > 60,
        text: (s, _c, cast) => { const m = cast.reunite(pastMentor(s), 'mentor')!; return { title: `Coffee with ${m}`, detail: `Things are hard, and ${m}, who once took a chance on them, hears about it and asks them to lunch. The advice is blunt and exactly right.` }; },
        effects: { stats: { stress: -6, confidence: 5, motivation: 6 } },
      },
    ],
  },

  {
    id: 'school-reunion',
    label: 'a reunion',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [28, 70],
    attributes: ['social'],
    photo: ['celebration-concert', 'relationship-friends'],
    cooldown: 10,
    repeatable: true,
    eligible: (s, c) => coherent(c) && dormantWhere(s, (n) => n.metAge < 18),
    weight: () => 0.03,
    scenarios: [
      {
        id: 'twenty-years',
        text: (s, _c, cast) => { const f = cast.reunite((n) => n.metAge < 18, 'friend'); const n = f ? s.npcs[f] : undefined; return { title: 'A school reunion', detail: n ? `Name badges, warm wine, and ${f}, who ${n.circumstances}. They talk until the caretaker turns the lights off.` : 'Name badges, warm wine, and faces that take a moment to place.' }; },
        effects: { stats: { social: 4, mood: 3, growth: 2 } },
      },
      {
        id: 'old-photos',
        text: (_s, _c, cast) => { const f = cast.reunite((n) => n.metAge < 18, 'friend'); return { title: 'An old class photo resurfaces', detail: f ? `Someone posts a class photo from thirty years ago. ${f} comments first, and a group chat comes back to life.` : 'Someone posts a class photo from thirty years ago, and a group chat comes back to life.' }; },
        effects: { stats: { social: 3, mood: 2 } },
      },
    ],
  },
];
