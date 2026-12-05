import { clamp } from '../../math';
import { goodOdds } from '../../context';
import { setTrack, titleFor } from '../../careers';
import type { LifeEventDef } from '../types';
import { k$, option, t, together } from './helpers';

/** Money situations: windfalls, obligations, exploitation and family claims. */
export const MONEY_SCENARIOS: LifeEventDef[] = [
  {
    id: 'lottery-win',
    label: 'a lottery win',
    category: 'financial',
    domain: 'money',
    magnitude: 'major',
    tone: 'positive',
    origin: 'random',
    ages: [18, 85],
    attributes: ['luck', 'thrift'],
    photo: ['ambition-horizon', 'sea-of-clouds', 'celebration-concert'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.0012 + t(s.traits.luck) * 0.0012,
    scenarios: [
      {
        id: 'big-prize',
        text: (_s, _c, cast) => ({ title: 'A winning lottery ticket', detail: `A ticket bought for ${cast.pick(['a colleague’s birthday sweepstake', 'no reason at all', 'the change in their pocket'])} wins ${k$(cast.money(400000, 1600000))}. They check the numbers seven times.` }),
        effects: { savings: [400000, 1500000], stats: { mood: 14, stress: -6 } },
        followUps: [{ id: 'family-disagreement', factor: 1.6, years: 3 }, { id: 'financial-exploitation', factor: 2, years: 4 }],
        dilemma: {
          shape: 'windfall',
          prompt: 'Security, ambition, family or patience?',
          options: [
            option({ id: 'secure', label: 'Clear debts and secure their future', summary: 'Pay off everything, invest the rest carefully.', possibilities: ['Lasting security', 'Little visible change'], affinity: (s) => t(s.traits.thrift) * 70 + (100 - s.traits.risk) * 0.4 + s.debt / 2000, apply: (ctx) => { const s = ctx.state; const pay = Math.min(s.debt, s.savings); s.debt -= pay; s.savings -= pay; if (s.home) { const m = Math.min(s.home.mortgage, s.savings * 0.5); s.home.mortgage -= m; s.savings -= m; } s.stress = clamp(s.stress - 10); s.flags.secure = s.age; } }),
            option({ id: 'business', label: 'Invest in starting a business', summary: 'Use the money to build something.', possibilities: ['A company of their own', 'Losing much of it'], affinity: (s) => t(s.traits.risk) * 60 + t(s.traits.ambition) * 50, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.priorLevel = s.level; const invested = Math.round(s.savings * 0.5); s.savings -= invested; setTrack(s, 'founder', 2); s.venture = { stage: 'early', years: 0, value: invested }; s.title = titleFor(s); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.6, title: 'Starts a business with the winnings', detail: `Half the prize, ${k$(invested)}, goes into it.` }); } }),
            option({ id: 'family', label: 'Share it with their family', summary: 'Pay off their parents’ mortgage, help siblings.', possibilities: ['Gratitude and closeness', 'Requests that never stop'], affinity: (s) => t(s.traits.attachment) * 60 + t(s.traits.empathy) * 40, apply: (ctx) => { const s = ctx.state; s.savings = Math.round(s.savings * 0.55); s.family = clamp(s.family + 14); s.flags.generous = s.age; }, followUps: [{ id: 'family-disagreement', factor: 1.5, years: 4 }] }),
            option({ id: 'plan', label: 'Tell no one and take a year to plan', summary: 'Park it somewhere safe and think.', possibilities: ['Wise decisions later', 'Secrecy weighing on them'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.steadiness) * 40, effects: { stats: { stress: -4, growth: 4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'hidden-debt',
    label: 'an unpaid obligation',
    category: 'financial',
    domain: 'money',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [20, 80],
    attributes: ['thrift', 'luck'],
    photo: ['rain-window', 'work-office'],
    eligible: (s) => s.track !== 'school',
    weight: (s) => 0.01 + (s.flags.divorced !== undefined ? 0.01 : 0) + (100 - s.traits.thrift) * 0.0001,
    scenarios: [
      {
        id: 'tax-bill',
        when: (s) => s.track === 'founder' || s.track === 'creative' || s.income > 30000,
        text: (_s, _c, cast) => ({ title: 'A tax demand for past years', detail: `A letter from the tax office: ${k$(cast.money(8000, 35000))} owed from an error three years ago, plus penalties, due in sixty days.` }),
        effects: { stats: { stress: 12, mood: -6 } },
        dilemma: {
          shape: 'debt-response',
          prompt: 'How do they deal with it?',
          options: [
            option({ id: 'pay', label: 'Pay it from savings', summary: 'Painful and done.', possibilities: ['A clean slate', 'An empty safety net'], affinity: (s) => s.savings / 1000 + t(s.traits.thrift) * 30, effects: { savings: [-30000, -8000] } }),
            option({ id: 'plan', label: 'Get advice and agree a payment plan', summary: 'Spread it out, lawfully.', possibilities: ['Manageable payments', 'Years of a small weight'], affinity: (s) => t(s.traits.discipline) * 60, effects: { debt: [8000, 30000], stats: { stress: -4 } } }),
            option({ id: 'dispute', label: 'Challenge it formally', summary: 'They think the calculation is wrong.', possibilities: ['The bill reduced or cancelled', 'Extra costs if they lose'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.intelligence) * 30, apply: (ctx, r, c) => { if (r.chance(goodOdds(0.4, ctx.state.traits.luck))) ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'positive', weight: 0.3, title: 'The tax demand is withdrawn', detail: 'Months of letters, and then a one-line apology.' }); else { ctx.state.debt += 28000; ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'negative', weight: 0.35, title: 'The challenge fails', detail: 'The bill stands, now with fees.' }); } } }),
          ],
        },
      },
      {
        id: 'guaranteed-loan',
        when: (s) => !!s.people.ex || !!s.people.sibling,
        text: (s, _c, cast) => { const who = s.people.ex ? cast.person('ex') : cast.person('sibling'); return { title: `A loan they guaranteed for ${who} has defaulted`, detail: `Years ago they co-signed a loan for ${who}. ${who} stopped paying. The lender now wants ${k$(cast.money(10000, 40000))} from them.` }; },
        effects: { stats: { stress: 14, family: -4 } },
        dilemma: {
          shape: 'debt-response',
          prompt: 'Who pays for someone else’s broken promise?',
          options: [
            option({ id: 'pay-and-pursue', label: 'Pay, then pursue them for it', summary: 'Settle with the lender; recover what they can.', possibilities: ['Getting some back', 'A permanent rift'], affinity: (s) => t(s.traits.confidence) * 50 + s.savings / 2000, effects: { savings: [-35000, -10000], stats: { family: -6 } } }),
            option({ id: 'advice', label: 'Seek legal and debt advice', summary: 'Understand exactly what they owe.', possibilities: ['A reduced settlement', 'A long process'], affinity: (s) => t(s.traits.discipline) * 60, effects: { debt: [5000, 20000], stats: { stress: -4 } } }),
            option({ id: 'absorb', label: 'Quietly absorb it', summary: 'Pay it and never mention it.', possibilities: ['Peace in the family', 'Resentment'], affinity: (s) => t(s.traits.attachment) * 60, effects: { debt: [10000, 35000] } }),
          ],
        },
      },
      {
        id: 'forgotten-account',
        text: (_s, _c, cast) => ({ title: 'An old debt resurfaces', detail: `A collection agency writes about a card they thought was closed. Interest has turned ${k$(cast.money(2000, 6000))} into far more.` }),
        effects: { debt: [5000, 14000], stats: { stress: 8 } },
      },
    ],
  },

  {
    id: 'financial-exploitation',
    label: 'being financially exploited',
    category: 'financial',
    domain: 'money',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [18, 85],
    attributes: ['empathy', 'approval'],
    photo: ['portrait-silhouette', 'rain-window'],
    eligible: (s) => s.savings > 8000,
    weight: (s) => 0.005 + t(s.traits.approval) * 0.006 + (s.age > 70 ? 0.008 : 0) + (s.social < 35 ? 0.006 : 0),
    scenarios: [
      {
        id: 'romance-scam',
        when: (s) => !together(s),
        text: (_s, _c, cast) => ({ title: 'Someone they met online asks for money', detail: `${cast.fresh()}, whom they have messaged every night for months, needs ${k$(cast.money(5000, 20000))} urgently to get home. They have never met.` }),
        dilemma: {
          shape: 'trust-or-doubt',
          prompt: 'Send the money, or check the story first?',
          options: [
            option({ id: 'check', label: 'Talk to a friend and check the story', summary: 'Pause before sending anything.', possibilities: ['Discovering a scam in time', 'Losing someone they cared about'], affinity: (s) => t(s.traits.steadiness) * 50 + s.social * 0.4, apply: (ctx, _r, c) => { ctx.state.mood = clamp(ctx.state.mood - 8); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'mixed', weight: 0.4, title: 'They realise it was a scam', detail: 'The profile disappears within the hour. So does a little of their trust.' }); } }),
            option({ id: 'send', label: 'Send the money', summary: 'They trust this person.', possibilities: ['Losing it all', 'More requests'], affinity: (s) => t(s.traits.approval) * 50 + (100 - s.social) * 0.4 + t(s.traits.impulsiveness) * 30, effects: { savings: [-22000, -5000], stats: { mood: -12, confidence: -6 } }, followUps: [{ id: 'loneliness', factor: 1.6, years: 2 }] }),
          ],
        },
      },
      {
        id: 'relative-taking',
        when: (s) => s.age > 55,
        text: (_s, _c, cast) => ({ title: 'Money is going missing', detail: `A relative, ${cast.person('cousin')}, has been "helping" with their banking. Small, steady amounts have gone missing for a year.` }),
        dilemma: {
          shape: 'confront-or-let-go',
          prompt: 'Protect their money, or protect the peace?',
          options: [
            option({ id: 'bank-advice', label: 'Speak to the bank and an adviser', summary: 'Lock things down and get professional help.', possibilities: ['Protection', 'A family rupture'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.discipline) * 30, effects: { stats: { family: -8, stress: 4 }, savings: [-8000, -2000] } }),
            option({ id: 'confront', label: 'Confront the relative privately', summary: 'Ask for it to stop, and the money back.', possibilities: ['An apology and repayment', 'Denial'], affinity: (s) => t(s.traits.attachment) * 50, effects: { savings: [-10000, 0], stats: { family: -4 } } }),
            option({ id: 'ignore', label: 'Let it go to keep the peace', summary: 'Family is family.', possibilities: ['It continues'], affinity: (s) => t(s.traits.approval) * 50 + (100 - s.traits.confidence) * 0.4, lasting: [{ key: 'expenses', amount: 4000, years: 4 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'support-relative',
    label: 'supporting a struggling relative',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [22, 80],
    attributes: ['empathy', 'attachment', 'thrift'],
    photo: ['family-embrace', 'hands-reach'],
    eligible: (s) => s.track !== 'school' && s.track !== 'student',
    weight: (s) => 0.005 + (s.household.wealth < 40 ? 0.005 : 0),
    scenarios: [
      {
        id: 'sibling-crisis',
        text: (_s, _c, cast) => ({ title: `${cast.person('sibling')} is in crisis`, detail: `${cast.person('sibling')} has lost their job and is behind on rent. They have two children and nowhere else to turn.` }),
        dilemma: {
          shape: 'help-or-protect',
          prompt: 'How much do they help?',
          options: [
            option({ id: 'take-in', label: 'Take the family in for a while', summary: 'A crowded home and a family kept together.', possibilities: ['A bond for life', 'Tension at home', 'An open-ended arrangement'], affinity: (s) => t(s.traits.attachment) * 60 + t(s.traits.empathy) * 40, effects: { stats: { family: 12, stress: 10 } }, lasting: [{ key: 'expenses', amount: 6000, years: 2 }] }),
            option({ id: 'money', label: 'Send money each month', summary: 'Practical help with limits.', possibilities: ['Stability for them', 'Strain on their own finances'], affinity: (s) => s.savings / 4000 + t(s.traits.empathy) * 30, effects: { stats: { family: 6 } }, lasting: [{ key: 'expenses', amount: 4500, years: 3 }] }),
            option({ id: 'boundary', label: 'Help them make a plan, but not with money', summary: 'Advice, contacts, encouragement.', possibilities: ['Self-reliance', 'Feeling abandoned'], affinity: (s) => t(s.traits.thrift) * 50 + t(s.traits.independence) * 30, effects: { stats: { family: -4 } } }),
          ],
        },
      },
      {
        id: 'nephew-tuition',
        when: (s) => s.age > 35 && s.savings > 20000,
        text: (_s, _c, cast) => ({ title: 'A niece’s university fees', detail: `${cast.person('sibling')}’s daughter has a university place she cannot afford. Nobody asks directly. Everyone looks at them.` }),
        dilemma: {
          shape: 'generosity',
          prompt: 'Do they pay?',
          options: [
            option({ id: 'pay', label: 'Pay her fees', summary: 'An investment in someone else’s future.', possibilities: ['A grateful niece', 'Less for their own retirement'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.attachment) * 40, effects: { savings: [-30000, -12000], stats: { family: 12, growth: 4 } } }),
            option({ id: 'loan', label: 'Offer a loan instead', summary: 'Help with conditions.', possibilities: ['Repaid over years', 'An awkward debt in the family'], affinity: (s) => t(s.traits.thrift) * 50, effects: { savings: -15000, stats: { family: 4 } } }),
            option({ id: 'decline', label: 'Explain they cannot', summary: 'Their own future comes first.', possibilities: ['Security', 'Cooler family gatherings'], affinity: (s) => t(s.traits.independence) * 50 + s.children * 15, effects: { stats: { family: -6 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'parent-needs-money',
    label: 'a parent needing financial support',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [25, 70],
    attributes: ['attachment', 'empathy'],
    photo: ['family-embrace', 'lake-cabin'],
    eligible: (s) => s.track !== 'student',
    weight: (s) => 0.004 + (s.household.wealth < 45 ? 0.007 : 0),
    scenarios: [
      {
        id: 'pension-gap',
        text: (s) => ({ title: 'Their parents cannot cover their bills', detail: `${s.household.parentsTogether ? 'Their parents’' : 'Their mother’s'} pension has not kept up. The heating has been off for weeks; they only found out by accident.` }),
        dilemma: {
          shape: 'self-or-family',
          prompt: 'How do they keep their parents warm?',
          options: [
            option({ id: 'monthly', label: 'Support them every month', summary: 'Quietly, for as long as it takes.', possibilities: ['Parents who are safe and warm', 'Less saved for themselves'], affinity: (s) => t(s.traits.attachment) * 70 + t(s.traits.empathy) * 30, effects: { stats: { family: 10 } }, lasting: [{ key: 'expenses', amount: 5000, years: 6 }] }),
            option({ id: 'move-in', label: 'Invite them to move in', summary: 'One household, shared costs, less space.', possibilities: ['Closeness across generations', 'Friction'], affinity: (s) => t(s.traits.attachment) * 60 + (s.home ? 30 : -30), effects: { stats: { family: 14, stress: 8 } }, apply: (ctx) => { if (together(ctx.state)) ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 6); } }),
            option({ id: 'benefits', label: 'Help them claim support they are owed', summary: 'Forms, phone queues and advocacy.', possibilities: ['Long-term help without draining savings', 'A slow process'], affinity: (s) => t(s.traits.discipline) * 60, effects: { stats: { family: 6, stress: 4 } } }),
          ],
        },
      },
    ],
  },
];

