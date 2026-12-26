import { clamp } from '../../math';
import { goodOdds } from '../../context';
import type { LifeEventDef } from '../types';
import type { LifeState } from '../../types';
import { lonely, option, t, together } from './helpers';

/** Library v10: situations that belong to the years after about sixty. */
const grownChild = (s: LifeState) => s.children > 0 && s.flags.firstChild !== undefined && s.age - s.flags.firstChild >= 25;

export const LATER_LIFE_EVENTS: LifeEventDef[] = [
  {
    id: 'telling-their-story',
    label: 'being asked for their story',
    category: 'personal',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [62, 80],
    attributes: ['empathy', 'curiosity'],
    photo: ['portrait-gaze', 'solitude-house', 'everyday-coffee'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.007 + t(s.traits.curiosity) * 0.005,
    scenarios: [
      {
        id: 'recorder',
        text: (_s, _c, cast) => ({ title: 'Someone wants to record their life', detail: `${cast.fresh()}, a student at the local college, is collecting life stories and puts a recorder on the kitchen table. The first question is easy. The second is not.` }),
        dilemma: {
          shape: 'what-to-tell',
          prompt: 'How much of the truth do they tell?',
          options: [
            option({ id: 'all', label: 'Tell it as it was', summary: 'The failures too.', possibilities: ['Relief', 'Someone hurt by an old truth'], affinity: (s) => t(s.traits.confidence) * 40 + t(s.traits.independence) * 40, effects: { stats: { growth: 7, stress: 2 } } }),
            option({ id: 'gentle', label: 'Tell the version that hurts nobody', summary: 'Leave out two names and one summer.', possibilities: ['A warm keepsake', 'Knowing what is missing'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { mood: 5, social: 3 } } }),
            option({ id: 'no', label: 'Say there is nothing to tell', summary: 'Tea, small talk, goodbye.', possibilities: ['Privacy', 'A story that goes untold'], affinity: (s) => (100 - s.traits.confidence) * 0.5, effects: { stats: { mood: -2 } } }),
          ],
        },
      },
      {
        id: 'box-of-photographs',
        text: (_s, _c, cast) => ({ title: 'A box of photographs with no names on them', detail: `${cast.person('sibling')} brings round a shoebox from the old house. They are now the only two people who know who most of these faces are.` }),
        dilemma: {
          shape: 'what-to-keep',
          prompt: 'What do they do with the box?',
          options: [
            option({ id: 'label', label: 'Sit down together and name everyone', summary: 'A winter of Sunday afternoons.', possibilities: ['Stories neither had heard', 'An old argument'], affinity: (s) => t(s.traits.attachment) * 60 + t(s.traits.discipline) * 20, effects: { stats: { family: 9, growth: 3 } } }),
            option({ id: 'share', label: 'Copy them and send them to everyone', summary: 'Let the family do the remembering.', possibilities: ['Replies from distant cousins', 'Silence'], affinity: (s) => t(s.traits.social) * 60, effects: { savings: -300, stats: { family: 5, social: 4 } } }),
            option({ id: 'keep', label: 'Keep a handful and let the rest go', summary: 'Not every face needs a name.', possibilities: ['Lightness', 'A small regret'], affinity: (s) => t(s.traits.independence) * 50, effects: { stats: { stress: -3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'giving-up-driving',
    label: 'the question of driving',
    category: 'personal',
    domain: 'health',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [68, 80],
    attributes: ['independence', 'steadiness'],
    photo: ['travel-road', 'fog-road', 'city-rain'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.006 + Math.max(0, 75 - s.health) * 0.0005,
    scenarios: [
      {
        id: 'near-miss',
        text: () => ({ title: 'A near miss at a junction', detail: 'Nobody is hurt. The other driver is kind about it, which is somehow worse. They sit in the car for a long time before starting it again.' }),
        dilemma: {
          shape: 'independence-or-safety',
          prompt: 'Do they keep driving?',
          options: [
            option({ id: 'stop', label: 'Hand over the keys', summary: 'Better a year early than a day late.', possibilities: ['Peace of mind', 'A smaller world'], affinity: (s) => t(s.traits.empathy) * 40 + t(s.traits.steadiness) * 30 + (s.health < 60 ? 25 : 0), effects: { savings: [2000, 5000], stats: { social: -5, stress: -4 } } }),
            option({ id: 'local', label: 'Only short trips, in daylight', summary: 'The shops, the surgery, nowhere new.', possibilities: ['Independence kept for now', 'The same question next year'], affinity: (s) => t(s.traits.discipline) * 50, effects: { stats: { social: -2, stress: 1 } } }),
            option({ id: 'carry-on', label: 'Tell nobody and carry on', summary: 'It could have happened to anyone.', possibilities: ['Freedom', 'A worry they carry alone'], affinity: (s) => t(s.traits.independence) * 50 + t(s.traits.risk) * 20, effects: { stats: { stress: 6 } } }),
          ],
        },
      },
      {
        id: 'eye-test',
        text: (s, _c, cast) => ({ title: 'The optician pauses before speaking', detail: `Their sight is just within the limit for driving, this year. ${together(s) ? cast.person('partner') : cast.person('friend')} was waiting outside and saw their face.` }),
        dilemma: {
          shape: 'independence-or-safety',
          prompt: 'What do they do before next year’s test?',
          options: [
            option({ id: 'prepare', label: 'Learn the buses while they still have a choice', summary: 'A timetable on the fridge.', possibilities: ['A gentle change', 'Longer days out'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.curiosity) * 20, effects: { stats: { steadiness: 3, health: 2 } } }),
            option({ id: 'treatment', label: 'Pay for the eye operation', summary: 'Quick, common and not cheap.', possibilities: ['Clearer sight', 'Money gone for little'], when: (s) => s.savings > 8000, affinity: (s) => t(s.traits.confidence) * 40 + 20, apply: (ctx, r, c) => { const s = ctx.state; s.savings -= 5000; const ok = r.chance(goodOdds(0.8, s.traits.luck)); s.health = clamp(s.health + (ok ? 5 : 0)); s.mood = clamp(s.mood + (ok ? 6 : -3)); ctx.emit({ kind: 'outcome', domain: 'health', cause: c, tone: ok ? 'positive' : 'neutral', weight: 0.35, title: ok ? 'They can read the clock across the room' : 'Their sight is much the same', detail: ok ? 'Colours look newly washed. They had forgotten what leaves looked like from a distance.' : 'The surgeon says it will not get worse for a while. They had hoped for more.' }); } }),
            option({ id: 'ignore', label: 'Put the letter in a drawer', summary: 'A year is a long time.', possibilities: ['A normal year', 'A harder conversation later'], affinity: (s) => t(s.traits.impulsiveness) * 40 + 15, effects: { stats: { stress: 4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'work-after-retirement',
    label: 'being asked back to work',
    category: 'career',
    domain: 'career',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [61, 78],
    attributes: ['ambition', 'discipline'],
    photo: ['work-office', 'everyday-coffee', 'portrait-profile'],
    once: true,
    eligible: (s) => s.track === 'retired' && s.health > 40,
    weight: (s) => 0.007 + s.level * 0.001 + t(s.traits.ambition) * 0.005,
    scenarios: [
      {
        id: 'cover-for-a-season',
        text: (_s, _c, cast) => ({ title: 'Their old workplace needs them for three months', detail: `${cast.person('colleague')} rings. Two people have left, nobody understands the old system, and could they possibly come back until spring?` }),
        dilemma: {
          shape: 'useful-or-free',
          prompt: 'Do they go back?',
          options: [
            option({ id: 'return', label: 'Go back until spring', summary: 'The same desk, a new password.', possibilities: ['Being needed', 'Remembering why they left'], affinity: (s) => t(s.traits.ambition) * 50 + (s.savings < 40000 ? 40 : 0), effects: { savings: [5000, 14000], stats: { social: 5, confidence: 4, stress: 6 } } }),
            option({ id: 'by-phone', label: 'Answer questions by phone', summary: 'An hour here and there.', possibilities: ['Useful, on their own terms', 'A phone that never stops'], affinity: (s) => t(s.traits.empathy) * 50, effects: { savings: [500, 2500], stats: { confidence: 2, stress: 2 } } }),
            option({ id: 'no', label: 'Wish them luck', summary: 'They have a garden now.', possibilities: ['Days that stay their own', 'A flicker of guilt'], affinity: (s) => (100 - s.traits.ambition) * 0.6, effects: { stats: { satisfaction: 4, stress: -3 } } }),
          ],
        },
      },
      {
        id: 'teach-the-trade',
        text: (_s, _c, cast) => ({ title: 'An evening class needs a teacher', detail: `${cast.fresh()} runs the adult education centre and has twelve people signed up to learn what they did for a living, and nobody to teach it.` }),
        dilemma: {
          shape: 'give-back',
          prompt: 'Do they stand up in front of the class?',
          options: [
            option({ id: 'teach', label: 'Teach the whole course', summary: 'Ten Tuesdays and a lot of photocopying.', possibilities: ['Pride in someone else’s progress', 'Tired Wednesdays'], affinity: (s) => t(s.traits.empathy) * 40 + t(s.traits.confidence) * 40, effects: { savings: [600, 1500], stats: { growth: 6, social: 7, stress: 3 } } }),
            option({ id: 'one-evening', label: 'Do one evening and see', summary: 'A talk, some questions, home by nine.', possibilities: ['A pleasant surprise', 'Once being enough'], affinity: (s) => t(s.traits.curiosity) * 50, effects: { stats: { social: 3, confidence: 3 } } }),
            option({ id: 'decline', label: 'Say they are out of date', summary: 'The work has moved on, and so have they.', possibilities: ['An honest answer', 'Twelve disappointed people'], affinity: (s) => (100 - s.traits.confidence) * 0.6, effects: { stats: { confidence: -2 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'grown-child-turns',
    label: 'a grown child with a question',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [58, 80],
    attributes: ['attachment', 'independence'],
    photo: ['family-embrace', 'solitude-house', 'hands-reach'],
    once: true,
    eligible: grownChild,
    weight: () => 0.03,
    scenarios: [
      {
        id: 'moves-back-in',
        text: () => ({ title: 'Their child asks to move back home', detail: 'A job has ended and so has a lease. It is only until things settle, they say, standing in the hall with two suitcases and a plant.' }),
        dilemma: {
          shape: 'make-room',
          prompt: 'On what terms do they open the door?',
          options: [
            option({ id: 'open', label: 'No terms at all', summary: 'The bed is already made.', possibilities: ['Closeness they had missed', 'A stay with no end'], affinity: (s) => t(s.traits.attachment) * 70, effects: { stats: { family: 9, stress: 5 } }, lasting: [{ key: 'expenses', amount: 3000, years: 2 }] }),
            option({ id: 'terms', label: 'Six months, and a share of the bills', summary: 'Love, with a date on it.', possibilities: ['Respect on both sides', 'A stiff first week'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.thrift) * 20, effects: { stats: { family: 5, stress: 2 } } }),
            option({ id: 'deposit', label: 'Pay the deposit on a place of their own', summary: 'Help that keeps two front doors.', possibilities: ['Independence for both', 'Hurt behind the thanks'], when: (s) => s.savings > 15000, affinity: (s) => t(s.traits.independence) * 50 + Math.min(30, s.savings / 8000), effects: { savings: [-7000, -4000], stats: { family: 3 } } }),
          ],
        },
      },
      {
        id: 'plans-for-them',
        when: (s) => s.age >= 66,
        text: () => ({ title: 'Their child wants to talk about "the future"', detail: 'There are leaflets on the table: a flat with a warden, an annexe, a form about who decides if they cannot. Everyone is being very careful with their voices.' }),
        dilemma: {
          shape: 'who-decides',
          prompt: 'How do they answer the leaflets?',
          options: [
            option({ id: 'plan', label: 'Fill in the forms together', summary: 'Decide now, while it is theirs to decide.', possibilities: ['A weight lifted from everyone', 'A sobering afternoon'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.empathy) * 30, effects: { savings: -900, stats: { family: 7, stress: -4 } } }),
            option({ id: 'own-list', label: 'Write their own list of conditions', summary: 'A window, a garden, and no singing.', possibilities: ['Being heard', 'A list nobody can meet'], affinity: (s) => t(s.traits.independence) * 60, effects: { stats: { independence: 3, family: 3 } } }),
            option({ id: 'refuse', label: 'Put the leaflets in the recycling', summary: 'They are not there yet.', possibilities: ['Dignity', 'A worried child'], affinity: (s) => t(s.traits.confidence) * 40 + (s.health > 65 ? 25 : 0), effects: { stats: { family: -5, confidence: 2 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'a-place-to-belong',
    label: 'a new circle in later life',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [60, 80],
    attributes: ['social', 'curiosity'],
    photo: ['relationship-friends', 'celebration-concert', 'mist-pines'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.007 + (lonely(s) ? 0.02 : 0) + t(s.traits.social) * 0.004,
    scenarios: [
      {
        id: 'choir',
        text: (_s, _c, cast) => ({ title: 'A choir that takes anyone', detail: `${cast.person('neighbour')} drags them along on a wet Thursday. Forty people of no particular talent are making a sound that stops them in the doorway.` }),
        dilemma: {
          shape: 'join-in',
          prompt: 'Do they go back the next week?',
          options: [
            option({ id: 'join', label: 'Join, and buy the folder', summary: 'Second row, next to someone who hums.', possibilities: ['Friends who notice when they are missing', 'A solo they did not ask for'], affinity: (s) => t(s.traits.social) * 60 + 15, effects: { stats: { social: 10, mood: 6 } } }),
            option({ id: 'help', label: 'Help with the chairs and the tea', summary: 'Part of it, without singing.', possibilities: ['A quiet way in', 'Always being the one who washes up'], affinity: (s) => t(s.traits.empathy) * 50, effects: { stats: { social: 6, satisfaction: 3 } } }),
            option({ id: 'listen', label: 'Thank them and stay at home', summary: 'It was lovely. It is not for them.', possibilities: ['Quiet evenings', 'Another long winter'], affinity: (s) => (100 - s.traits.social) * 0.6, effects: { stats: { social: -2 } } }),
          ],
        },
      },
      {
        id: 'allotment',
        text: (_s, _c, cast) => ({ title: 'A plot comes free at the allotments', detail: `They had forgotten they were on the list. It is waist-high in brambles, and ${cast.fresh()} from the next plot is already leaning on the fence with advice.` }),
        dilemma: {
          shape: 'take-it-on',
          prompt: 'Do they take on the plot?',
          options: [
            option({ id: 'whole', label: 'Take it, brambles and all', summary: 'New boots and a bad back.', possibilities: ['Strength they thought had gone', 'More beans than anyone can eat'], affinity: (s) => t(s.traits.discipline) * 40 + (s.health > 55 ? 30 : 0), effects: { savings: -300, stats: { health: 5, mood: 5, social: 4 } } }),
            option({ id: 'share', label: 'Split it with a neighbour', summary: 'Half the digging, half the marrows.', possibilities: ['Company', 'Different ideas about slugs'], affinity: (s) => t(s.traits.social) * 50 + 10, effects: { stats: { social: 7, health: 2 } } }),
            option({ id: 'pass', label: 'Let the next person have it', summary: 'The list is long and the ground is hard.', possibilities: ['A rested back', 'Walking past it every spring'], affinity: (s) => (100 - s.health) * 0.6, effects: { stats: { steadiness: 1 } } }),
          ],
        },
      },
    ],
  },
];
