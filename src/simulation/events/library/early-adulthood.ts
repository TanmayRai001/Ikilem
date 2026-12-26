import { clamp } from '../../math';
import { goodOdds } from '../../context';
import type { LifeEventDef } from '../types';
import { employed, option, t } from './helpers';

/** Library v11: situations that belong to the years between school and about thirty. */
export const EARLY_ADULTHOOD_EVENTS: LifeEventDef[] = [
  {
    id: 'shared-flat',
    label: 'trouble in a shared flat',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [19, 30],
    attributes: ['steadiness', 'confidence'],
    photo: ['city-street', 'everyday-coffee', 'city-night'],
    once: true,
    eligible: (s) => !s.home && s.children === 0 && s.relationship.status !== 'married' && s.track !== 'school',
    weight: () => 0.03,
    scenarios: [
      {
        id: 'unpaid-rent',
        text: (_s, _c, cast) => ({ title: 'A flatmate stops paying the rent', detail: `${cast.fresh()} is two months behind and has started coming home after everyone is asleep. All the names are on the same lease.` }),
        dilemma: {
          shape: 'fair-or-kind',
          prompt: 'What do they do about the missing rent?',
          options: [
            option({ id: 'cover', label: 'Cover it for now', summary: 'Everyone has a bad month.', possibilities: ['Being paid back', 'Not being paid back'], affinity: (s) => t(s.traits.empathy) * 60, effects: { savings: [-900, -300], stats: { social: 4, stress: 2 } } }),
            option({ id: 'talk', label: 'Call a meeting at the kitchen table', summary: 'Awkward, overdue and necessary.', possibilities: ['A plan', 'A slammed door'], affinity: (s) => t(s.traits.confidence) * 60, effects: { stats: { confidence: 4, stress: 3 } } }),
            option({ id: 'leave', label: 'Find somewhere else to live', summary: 'Somebody else’s problem by the end of the month.', possibilities: ['Quiet', 'A lost deposit'], affinity: (s) => t(s.traits.independence) * 50, effects: { savings: [-1200, -600], stats: { stress: -3, social: -3, independence: 2 } } }),
          ],
        },
      },
      {
        id: 'living-with-a-friend',
        text: (_s, _c, cast) => ({ title: 'Living with their best friend is not working', detail: `It is the dishes, and the door, and the way ${cast.person('friend')} says "chill". They used to talk every day. Now they leave notes.` }),
        dilemma: {
          shape: 'friendship-or-space',
          prompt: 'How do they save the friendship?',
          options: [
            option({ id: 'honest', label: 'Say what is actually wrong', summary: 'All of it, once, without a list.', possibilities: ['A friendship that gets stronger', 'Things that cannot be unsaid'], affinity: (s) => t(s.traits.confidence) * 40 + t(s.traits.empathy) * 40, effects: { stats: { social: 5, growth: 4, stress: 2 } } }),
            option({ id: 'move-out', label: 'Move out while they still like each other', summary: 'Two flats, one friendship.', possibilities: ['Missing each other again', 'Drifting'], affinity: (s) => t(s.traits.independence) * 60, effects: { savings: [-1000, -500], stats: { stress: -4, independence: 2 } } }),
            option({ id: 'endure', label: 'Say nothing until the lease ends', summary: 'Five more months. They can count.', possibilities: ['Peace on the surface', 'A grudge'], affinity: (s) => (100 - s.traits.confidence) * 0.6, effects: { stats: { stress: 5, social: -4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'wrong-course',
    label: 'doubts about their studies',
    category: 'personal',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [18, 27],
    attributes: ['curiosity', 'discipline'],
    photo: ['ambition-graduation', 'rain-window', 'portrait-young'],
    once: true,
    eligible: (s) => s.track === 'student' && s.studyYearsLeft >= 1 && s.yearsInRole >= 1,
    // Only a few years of study, straight after the decisions at the end of school, so the odds are high.
    weight: (s) => 0.3 + t(s.traits.curiosity) * 0.15,
    scenarios: [
      {
        id: 'another-lecture',
        text: () => ({ title: 'They sit in on the wrong lecture and love it', detail: 'A room mix-up, an hour about something they had never considered, and a walk home in which they do not think about their own course once.' }),
        dilemma: {
          shape: 'switch-or-finish',
          prompt: 'Do they change course?',
          options: [
            option({ id: 'switch', label: 'Switch, and add a year', summary: 'More debt, and mornings they look forward to.', possibilities: ['Work that fits them', 'Explaining it at home'], affinity: (s) => t(s.traits.curiosity) * 60 + t(s.traits.independence) * 20, apply: (ctx) => { const s = ctx.state; s.studyYearsLeft += 1; s.debt += 8000; s.motivation = clamp(s.motivation + 12); s.growth = clamp(s.growth + 6); } }),
            option({ id: 'both', label: 'Finish the course, take the other as an extra', summary: 'Two reading lists.', possibilities: ['The best of both', 'Tiredness'], affinity: (s) => t(s.traits.discipline) * 60, effects: { stats: { growth: 6, stress: 6 } } }),
            option({ id: 'finish', label: 'Put it out of their mind', summary: 'They are nearly halfway.', possibilities: ['A degree on time', 'A question that stays'], affinity: (s) => t(s.traits.approval) * 40 + s.expectation * 0.3, effects: { stats: { motivation: -4 } }, followUps: [{ id: 'road-not-taken', factor: 1.3, years: 8 }] }),
          ],
        },
      },
      {
        id: 'failed-module',
        weight: (s) => 1 + (100 - s.academics) / 60,
        text: (_s, _c, cast) => ({ title: 'They fail a module everyone else passed', detail: `The email arrives at midnight. ${cast.fresh()}, their tutor, writes only: "Come and see me. Bring nothing."` }),
        dilemma: {
          shape: 'ask-or-hide',
          prompt: 'Who do they tell about the failed module?',
          options: [
            option({ id: 'tutor', label: 'Go and see the tutor', summary: 'Say out loud that they are lost.', possibilities: ['A way back', 'An uncomfortable half hour'], affinity: (s) => t(s.traits.steadiness) * 40 + t(s.traits.confidence) * 30, effects: { stats: { motivation: 6, stress: -4, growth: 4 } } }),
            option({ id: 'alone', label: 'Resit it alone and tell nobody', summary: 'A summer in the library.', possibilities: ['Private pride', 'A lonely few months'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.independence) * 20, effects: { stats: { discipline: 3, stress: 6, social: -3 } } }),
            option({ id: 'home', label: 'Tell their family the truth', summary: 'The call they have been putting off.', possibilities: ['Kindness they did not expect', 'A long silence on the line'], affinity: (s) => t(s.traits.attachment) * 40 + s.family * 0.3, effects: { stats: { family: 5, stress: -2 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'first-boss',
    label: 'a lesson from an early job',
    category: 'career',
    domain: 'career',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [18, 29],
    attributes: ['confidence', 'approval'],
    photo: ['work-office', 'portrait-young', 'work-suit'],
    once: true,
    eligible: (s) => employed(s) && s.level <= 3,
    weight: () => 0.03,
    scenarios: [
      {
        id: 'unpaid-overtime',
        text: (_s, _c, cast) => ({ title: 'Everyone stays late, and nobody is paid for it', detail: `${cast.person('boss')} calls it "being part of the team". At eight in the evening the whole team is still there, watching to see who stands up first.` }),
        dilemma: {
          shape: 'stand-up-or-fit-in',
          prompt: 'Do they stand up?',
          options: [
            option({ id: 'leave', label: 'Put their coat on and say goodnight', summary: 'Every heartbeat audible.', possibilities: ['Others following', 'A cold morning'], affinity: (s) => t(s.traits.confidence) * 40 + t(s.traits.independence) * 40, effects: { stats: { confidence: 5, workConflict: 6, stress: -4 } } }),
            option({ id: 'stay', label: 'Stay with everyone else', summary: 'Not this month.', possibilities: ['Being trusted with more', 'Being taken for granted'], affinity: (s) => t(s.traits.approval) * 50 + t(s.traits.ambition) * 30, effects: { stats: { stress: 6, motivation: -2 } }, followUps: [{ id: 'unexpected-promotion', factor: 1.4, years: 3 }] }),
            option({ id: 'together', label: 'Talk to the others over lunch first', summary: 'Eight coats are harder to stare at than one.', possibilities: ['A change that lasts', 'Being called the ringleader'], affinity: (s) => t(s.traits.social) * 50 + t(s.traits.empathy) * 20, effects: { stats: { social: 6, workConflict: 3 } } }),
          ],
        },
      },
      {
        id: 'expensive-mistake',
        text: (_s, _c, cast) => ({ title: 'They make an expensive mistake', detail: `One wrong figure, sent to a customer on a Friday. ${cast.person('colleague')} has noticed. ${cast.person('boss')} has not, yet.` }),
        dilemma: {
          shape: 'own-up',
          prompt: 'What do they do before Monday?',
          options: [
            option({ id: 'own', label: 'Ring their boss that evening', summary: 'Before anyone else can.', possibilities: ['Trust earned the hard way', 'A formal warning'], affinity: (s) => t(s.traits.steadiness) * 40 + t(s.traits.confidence) * 40, apply: (ctx, r, c) => { const s = ctx.state; const ok = r.chance(goodOdds(0.65, s.traits.luck)); s.traits.confidence = clamp(s.traits.confidence + (ok ? 5 : -3)); s.workConflict = clamp(s.workConflict + (ok ? -4 : 8)); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: ok ? 'positive' : 'negative', weight: 0.3, title: ok ? 'Honesty counts for more than the mistake' : 'The mistake goes on their record', detail: ok ? '"Everyone does it once," says their boss. "Not everyone rings."' : 'A meeting, a letter, a careful few months.' }); } }),
            option({ id: 'fix', label: 'Spend the weekend fixing it quietly', summary: 'With luck, nobody need know.', possibilities: ['Nobody ever knowing', 'Someone finding out later'], affinity: (s) => t(s.traits.discipline) * 50, effects: { stats: { stress: 7, discipline: 2 } } }),
            option({ id: 'wait', label: 'Wait and see if anyone notices', summary: 'It might be nothing.', possibilities: ['It being nothing', 'A very bad Monday'], affinity: (s) => (100 - s.traits.confidence) * 0.5, effects: { stats: { stress: 5, workConflict: 5 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'something-to-stand-for',
    label: 'a cause of their own',
    category: 'personal',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [18, 30],
    attributes: ['empathy', 'curiosity'],
    photo: ['everyday-crowd', 'city-avenue', 'hands-reach'],
    once: true,
    eligible: (s) => s.track !== 'school',
    weight: (s) => 0.01 + t(s.traits.empathy) * 0.02,
    scenarios: [
      {
        id: 'the-library',
        text: (_s, _c, cast) => ({ title: 'The library they grew up in is closing', detail: `${cast.fresh()} is collecting signatures outside in the rain, with a clipboard in a plastic bag. They sign. They are asked if they are busy on Saturday.` }),
        dilemma: {
          shape: 'give-time',
          prompt: 'How much of themselves do they give to it?',
          options: [
            option({ id: 'organise', label: 'Help run the campaign', summary: 'Every Saturday until it is decided.', possibilities: ['Winning', 'Losing, among friends'], affinity: (s) => t(s.traits.ambition) * 30 + t(s.traits.social) * 40, apply: (ctx, r, c) => { const s = ctx.state; const won = r.chance(goodOdds(0.45, s.traits.luck)); s.social = clamp(s.social + 7); s.growth = clamp(s.growth + 5); s.mood = clamp(s.mood + (won ? 7 : -2)); ctx.emit({ kind: 'outcome', domain: 'growth', cause: c, tone: won ? 'positive' : 'mixed', weight: 0.35, title: won ? 'The library stays open' : 'The library closes anyway', detail: won ? 'Three days a week, run partly by volunteers. Their name is on the rota.' : 'They carry out the last boxes together and end up in the pub, planning the next thing.' }); } }),
            option({ id: 'saturday', label: 'Turn up on Saturday', summary: 'One day, one umbrella.', possibilities: ['New faces', 'Wet shoes'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { social: 4, mood: 3 } } }),
            option({ id: 'sign', label: 'Signing is enough', summary: 'They have a life to get started.', possibilities: ['Time for other things', 'Walking past the empty building'], affinity: (s) => (100 - s.traits.empathy) * 0.6, effects: { stats: { stress: -1 } } }),
          ],
        },
      },
      {
        id: 'night-shelter',
        text: (_s, _c, cast) => ({ title: 'A night shelter needs volunteers', detail: `${cast.person('friend')} does one night a month and is a person short. "Mostly it is tea," they say. "And listening."` }),
        dilemma: {
          shape: 'give-time',
          prompt: 'Do they take the shift?',
          options: [
            option({ id: 'regular', label: 'Take it, and put their name down for more', summary: 'The first Friday of every month.', possibilities: ['Seeing their own life differently', 'Carrying other people’s stories home'], affinity: (s) => t(s.traits.empathy) * 70, effects: { stats: { empathy: 4, growth: 7, stress: 3 } } }),
            option({ id: 'once', label: 'Do it this once', summary: 'A favour for a friend.', possibilities: ['A night they remember', 'Leaving it there'], affinity: (s) => t(s.traits.social) * 50, effects: { stats: { empathy: 2, social: 3 } } }),
            option({ id: 'money', label: 'Give some money instead', summary: 'It is what they can manage.', possibilities: ['Useful help', 'Feeling they ducked it'], affinity: (s) => (100 - s.traits.confidence) * 0.4 + 10, effects: { savings: [-200, -50], stats: { satisfaction: 1 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'friends-scatter',
    label: 'friends going separate ways',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [21, 32],
    attributes: ['social', 'attachment'],
    photo: ['relationship-friends', 'travel-road', 'celebration-concert'],
    once: true,
    eligible: (s) => s.social >= 35,
    weight: (s) => 0.012 + t(s.social) * 0.014,
    scenarios: [
      {
        id: 'last-summer',
        text: (_s, _c, cast) => ({ title: 'The last summer everyone is in one place', detail: `One has a job abroad, one is getting married, and ${cast.person('friend')} is going home for good. Someone suggests a house by the sea for a fortnight, before it all begins.` }),
        dilemma: {
          shape: 'now-or-sensible',
          prompt: 'Do they spend money they do not have on one last summer?',
          options: [
            option({ id: 'go', label: 'Go for the whole fortnight', summary: 'Too expensive, and impossible to repeat.', possibilities: ['The summer they talk about for ever', 'A thin autumn'], affinity: (s) => t(s.traits.social) * 50 + t(s.traits.impulsiveness) * 30, effects: { savings: [-1500, -700], stats: { social: 9, mood: 8 } } }),
            option({ id: 'weekend', label: 'Join them for the last weekend', summary: 'Two days, and the long drive back.', possibilities: ['Being there for the goodbye', 'Missing the jokes'], affinity: (s) => t(s.traits.discipline) * 50, effects: { savings: [-400, -150], stats: { social: 5, mood: 3 } } }),
            option({ id: 'skip', label: 'Say they cannot get away', summary: 'It is true, more or less.', possibilities: ['Money saved', 'Photographs they are not in'], affinity: (s) => t(s.traits.thrift) * 40 + t(s.traits.ambition) * 20, effects: { stats: { social: -5 } }, followUps: [{ id: 'losing-touch', factor: 1.5, years: 3 }] }),
          ],
        },
      },
      {
        id: 'quiet-group-chat',
        text: (_s, _c, cast) => ({ title: 'The group chat goes quiet', detail: `It used to be two hundred messages a day. The last one, from ${cast.person('friend')}, is a birthday cake with no replies under it.` }),
        dilemma: {
          shape: 'hold-on-or-let-go',
          prompt: 'Do they try to keep the group together?',
          options: [
            option({ id: 'date', label: 'Fix a date and book the table', summary: 'Somebody has to be the one who organises.', possibilities: ['A yearly tradition', 'Three people and seven excuses'], affinity: (s) => t(s.traits.social) * 60 + t(s.traits.discipline) * 10, effects: { savings: [-250, -100], stats: { social: 8 } } }),
            option({ id: 'one', label: 'Ring the one they miss most', summary: 'Not a message. A call.', possibilities: ['A friendship for life', 'Voicemail'], affinity: (s) => t(s.traits.attachment) * 60, effects: { stats: { social: 5, mood: 3 } } }),
            option({ id: 'let-go', label: 'Let it fade', summary: 'People grow into different lives.', possibilities: ['Room for new people', 'A loneliness that comes later'], affinity: (s) => t(s.traits.independence) * 50, effects: { stats: { social: -6, independence: 2 } } }),
          ],
        },
      },
    ],
  },
];
