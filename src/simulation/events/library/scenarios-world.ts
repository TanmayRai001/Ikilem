import { clamp } from '../../math';
import { goodOdds } from '../../context';
import { setTrack } from '../../careers';
import { react } from '../resolve';
import type { LifeEventDef } from '../types';
import { k$, option, t, working } from './helpers';

/**
 * Dangerous environments, health turning points and the unexpected. Crime is
 * depicted through its costs and through ways out; no option is rewarded for
 * taking part.
 */
export const WORLD_SCENARIOS: LifeEventDef[] = [
  {
    id: 'partner-criminal-links',
    label: 'a business partner’s criminal associations',
    category: 'personal',
    domain: 'career',
    magnitude: 'major',
    tone: 'negative',
    origin: 'random',
    ages: [22, 75],
    attributes: ['steadiness', 'confidence'],
    photo: ['city-night', 'portrait-silhouette', 'architecture-towers'],
    once: true,
    eligible: (s) => s.track === 'founder' && !!s.venture,
    weight: () => 0.006,
    scenarios: [
      {
        id: 'laundering',
        text: (_s, _c, cast) => ({ title: 'Their partner’s new investors are not what they seem', detail: `${cast.person('cofounder')} has brought in cash investors who pay in odd amounts and never sign anything. An accountant warns them it looks like money laundering.` }),
        dilemma: {
          shape: 'legal-crossroads',
          prompt: 'Walk away, investigate, or report?',
          options: [
            option({ id: 'exit-advice', label: 'End the partnership and take legal advice', summary: 'Get out cleanly, with a lawyer’s help.', possibilities: ['Protecting themselves', 'Losing the company'], affinity: (s) => t(s.traits.steadiness) * 50 + (100 - s.traits.risk) * 0.4, apply: (ctx, _r, c) => { const s = ctx.state; s.savings = Math.round(s.savings * 0.85); if (s.venture) s.venture.value *= 0.4; delete s.people.cofounder; ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.55, title: 'Walks away from the partnership', detail: 'Expensive, frightening and, their lawyer says, the right call.' }); } }),
            option({ id: 'investigate', label: 'Look into it through lawful means', summary: 'Gather the facts with professional help before acting.', possibilities: ['Clarity', 'Being drawn in deeper while they wait'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.intelligence) * 30, effects: { savings: -6000, stats: { stress: 12 } }, followUps: [{ id: 'legal-trouble', factor: 1.5, years: 2 }] }),
            option({ id: 'report', label: 'Report it to the authorities', summary: 'Hand it to people whose job this is.', possibilities: ['An investigation', 'Threats', 'The company collapsing'], affinity: (s) => t(s.traits.empathy) * 40 + t(s.traits.confidence) * 40, apply: (ctx, r, c) => { const s = ctx.state; s.stress = clamp(s.stress + 15); if (s.venture) s.venture.stage = 'failed'; setTrack(s, 'between', s.flags.priorLevel ?? s.level); delete s.people.cofounder; const ev = ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.7, title: r.chance(0.5) ? 'Their report leads to arrests' : 'An investigation closes the company', detail: 'They lose the business and keep their name.' }); react(ctx, ev, 0.5); } }),
          ],
        },
      },
    ],
  },

  {
    id: 'loan-shark',
    label: 'dangerous lenders',
    category: 'financial',
    domain: 'money',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [18, 70],
    attributes: ['impulsiveness', 'luck'],
    photo: ['city-night', 'rain-window', 'city-street'],
    once: true,
    eligible: (s) => s.debt > 25000 && s.savings < 3000,
    weight: (s) => 0.01 + (s.flags.riskyCircle !== undefined ? 0.03 : 0) + t(s.traits.impulsiveness) * 0.01,
    scenarios: [
      {
        id: 'offer-of-cash',
        text: (_s, _c, cast) => ({ title: 'Someone offers fast cash, no questions asked', detail: `${cast.fresh()}, an acquaintance of an acquaintance, offers ${k$(cast.money(5000, 15000))} today. Repayment terms are "flexible". Everyone knows what that means.` }),
        dilemma: {
          shape: 'legal-crossroads',
          prompt: 'Where do they turn when the bills are overdue?',
          options: [
            option({ id: 'debt-advice', label: 'Refuse and go to a debt advice service', summary: 'Slow, free, and on their side.', possibilities: ['A manageable plan', 'Hard months'], affinity: (s) => t(s.traits.steadiness) * 50 + t(s.traits.discipline) * 40, effects: { stats: { stress: -6 } }, apply: (ctx) => { const s = ctx.state; s.flags.debtPlan = s.age; s.debt = Math.round(s.debt * 0.85); } }),
            option({ id: 'take', label: 'Take the money', summary: 'A problem for later.', possibilities: ['Threats', 'A debt that grows every week'], affinity: (s) => t(s.traits.impulsiveness) * 60 + (100 - s.traits.steadiness) * 0.4, effects: { savings: [5000, 12000], debt: [15000, 30000], stats: { stress: 20 } }, followUps: [{ id: 'emotional-crisis', factor: 2, years: 2 }, { id: 'legal-trouble', factor: 1.6, years: 3 }] }),
            option({ id: 'family', label: 'Swallow their pride and ask family', summary: 'An awkward conversation instead of a dangerous one.', possibilities: ['Help, with strings', 'Shame'], affinity: (s) => t(s.traits.attachment) * 50 + s.family * 0.4, effects: { debt: -6000, stats: { family: -4, stress: -4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'crime-witness',
    label: 'exposure to organised crime',
    category: 'unexpected',
    domain: 'place',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'external',
    ages: [16, 80],
    attributes: ['steadiness', 'confidence'],
    photo: ['city-night', 'city-street', 'city-rain'],
    once: true,
    eligible: (s, c) => c.profile.setting === 'city' || c.profile.childhood.social === 'difficult' || s.flags.riskyCircle !== undefined,
    weight: () => 0.004,
    scenarios: [
      {
        id: 'saw-something',
        text: () => ({ title: 'They witness something they should not have', detail: 'Walking home late, they see a beating outside a bar that everyone knows is run by a local gang. The next morning, police ask for witnesses.' }),
        dilemma: {
          shape: 'legal-crossroads',
          prompt: 'Do they come forward?',
          options: [
            option({ id: 'testify', label: 'Give a statement to the police', summary: 'The right thing, with real risk.', possibilities: ['Justice', 'Fear for months', 'Witness protection measures'], affinity: (s) => t(s.traits.empathy) * 50 + t(s.traits.confidence) * 40, effects: { stats: { stress: 14, confidence: 4, growth: 6 } } }),
            option({ id: 'anonymous', label: 'Report it anonymously', summary: 'Help without their name on it.', possibilities: ['Some safety', 'Wondering if it was enough'], affinity: (s) => t(s.traits.empathy) * 40 + (100 - s.traits.confidence) * 0.4, effects: { stats: { stress: 5 } } }),
            option({ id: 'move', label: 'Say nothing and move neighbourhood', summary: 'Get away from it entirely.', possibilities: ['Safety', 'Guilt', 'Moving costs'], affinity: (s) => (100 - s.traits.steadiness) * 0.5 + s.children * 10, effects: { savings: -4000, stats: { social: -6 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'burnout-crossroads',
    label: 'burnout reaching home',
    category: 'personal',
    domain: 'health',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [22, 68],
    attributes: ['steadiness', 'discipline'],
    photo: ['rain-window', 'solitude-house', 'work-office'],
    eligible: (s) => working(s) && s.stress > 62,
    weight: (s) => 0.02 + (s.stress - 60) * 0.002 + (s.flags.workaholic !== undefined ? 0.02 : 0),
    scenarios: [
      {
        id: 'collapse-at-desk',
        text: () => ({ title: 'Their body says stop', detail: 'Chest pains at their desk. The tests are clear. The doctor’s verdict is not: "This is exhaustion, and it will get worse."' }),
        effects: { stats: { health: -8, stress: 4 } },
        dilemma: {
          shape: 'pause-or-push',
          prompt: 'Rest, slow down, or push on?',
          options: [
            option({ id: 'leave', label: 'Take medical leave and get support', summary: 'Months off, therapy, rest.', possibilities: ['Real recovery', 'A career interruption'], affinity: (s) => t(s.traits.steadiness) * 30 + (100 - s.traits.ambition) * 0.4 + s.health * 0.2, effects: { stats: { stress: -20, health: 6, mood: 4 }, savings: -4000 }, followUps: [{ id: 'recovery', factor: 2, years: 2 }, { id: 'new-purpose', factor: 1.5, years: 3 }] }),
            option({ id: 'reduce', label: 'Cut back to four days', summary: 'Keep the job, change the pace.', possibilities: ['A sustainable pace', 'Less income'], affinity: (s) => t(s.traits.discipline) * 40, effects: { stats: { stress: -10, satisfaction: 4 } } }),
            option({ id: 'push', label: 'Push through', summary: 'Just until the project ends.', possibilities: ['Getting through it', 'A worse collapse'], affinity: (s) => t(s.traits.ambition) * 60 + t(s.traits.approval) * 20, effects: { stats: { stress: 6 } }, followUps: [{ id: 'burnout-spiral', factor: 2.5, years: 2 }, { id: 'health-scare', factor: 1.8, years: 3 }] }),
          ],
        },
      },
      {
        id: 'relationship-strain',
        when: (s) => s.relationship.status === 'married' || s.relationship.status === 'partnered',
        text: (_s, _c, cast) => ({ title: 'Work exhaustion spills into home', detail: `${cast.person('partner')} says they have become someone else: short-tempered, absent, asleep on the sofa by nine.` }),
        dilemma: {
          shape: 'work-or-home',
          prompt: 'Defend the work, or listen?',
          options: [
            option({ id: 'listen', label: 'Admit it and make a plan together', summary: 'Hear it, and change something real.', possibilities: ['A closer partnership', 'Hard choices at work'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { quality: 8, stress: -6 } } }),
            option({ id: 'defend', label: 'Defend the work', summary: 'It is for both of them, after all.', possibilities: ['Arguments', 'Drifting apart'], affinity: (s) => t(s.traits.ambition) * 60, effects: { stats: { quality: -10 } }, followUps: [{ id: 'drifting-apart', factor: 2, years: 3 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'lifestyle-warning',
    label: 'a health warning',
    category: 'personal',
    domain: 'health',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [32, 80],
    attributes: ['discipline', 'impulsiveness'],
    photo: ['health-ward', 'fog-road', 'mist-pines'],
    once: true,
    eligible: (s) => s.health < 72 || s.coping > 30 || s.stress > 60,
    weight: (s) => 0.012 + (72 - s.health) * 0.0008 + s.coping * 0.0002,
    scenarios: [
      {
        id: 'blood-pressure',
        text: () => ({ title: 'A routine check-up is not routine', detail: 'High blood pressure, high cholesterol, and a doctor who does not soften it: change now, or face something serious within ten years.' }),
        dilemma: {
          shape: 'change-habits',
          prompt: 'How much of their life are they willing to change?',
          options: [
            option({ id: 'overhaul', label: 'Change everything: food, exercise, drinking', summary: 'Hard, and permanent.', possibilities: ['A healthier decade', 'Relapses'], affinity: (s) => t(s.traits.discipline) * 70, effects: { stats: { health: 10, mood: 4, coping: -8 } }, lasting: [{ key: 'health', amount: 1.5, years: 6 }] }),
            option({ id: 'small', label: 'Make a few small changes', summary: 'Walk more, eat a bit better.', possibilities: ['Modest improvement'], affinity: (s) => t(s.traits.steadiness) * 40, effects: { stats: { health: 4 } } }),
            option({ id: 'ignore', label: 'Take the pills and carry on', summary: 'Medicine instead of change.', possibilities: ['Nothing changes', 'A health scare later'], affinity: (s) => t(s.traits.impulsiveness) * 60, followUps: [{ id: 'health-scare', factor: 2, years: 6 }] }),
          ],
        },
      },
      {
        id: 'sleep',
        text: () => ({ title: 'Years of bad sleep catch up', detail: 'A sleep clinic finds what their partner has complained about for years. Untreated, it is quietly wearing their heart.' }),
        effects: { stats: { health: -4 } },
        dilemma: {
          shape: 'change-habits',
          prompt: 'Do they follow the treatment?',
          options: [
            option({ id: 'treat', label: 'Follow the treatment properly', summary: 'Awkward equipment, better nights.', possibilities: ['More energy than in years'], affinity: (s) => t(s.traits.discipline) * 60, effects: { stats: { health: 8, mood: 6, stress: -6 } } }),
            option({ id: 'half', label: 'Try it, then give up', summary: 'Too uncomfortable.', possibilities: ['Nothing changes'], affinity: (s) => t(s.traits.impulsiveness) * 50, effects: { stats: { health: -2 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'competition-win',
    label: 'winning a competition',
    category: 'unexpected',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [10, 80],
    attributes: ['luck', 'curiosity'],
    photo: ['celebration-concert', 'ambition-horizon'],
    once: true,
    eligible: (s) => s.interests >= 1 || s.flags.talent !== undefined || s.traits.curiosity > 55,
    weight: (s) => 0.006 + (s.flags.talent !== undefined ? 0.01 : 0),
    scenarios: [
      {
        id: 'writing-prize',
        text: (_s, _c, cast) => ({ title: 'They win a short-story prize', detail: `A story written in a fortnight of evenings wins a national prize: ${k$(cast.money(2000, 10000))}, and a literary agent asks to see more.` }),
        effects: { savings: [2000, 10000], stats: { confidence: 8, mood: 8 } },
        dilemma: {
          shape: 'hobby-or-career',
          prompt: 'What do they do with the attention?',
          options: [
            option({ id: 'write-more', label: 'Write seriously, alongside their job', summary: 'Early mornings and a novel.', possibilities: ['A book deal', 'An unfinished manuscript'], affinity: (s) => t(s.traits.curiosity) * 60 + t(s.traits.discipline) * 30, effects: { stats: { growth: 6, stress: 3 } }, apply: (ctx) => { ctx.state.flags.talent ??= ctx.state.age; ctx.state.interests++; } }),
            option({ id: 'enjoy', label: 'Enjoy it and leave it there', summary: 'A good story about a good story.', possibilities: ['A happy memory'], affinity: (s) => (100 - s.traits.ambition) * 0.5, effects: { stats: { mood: 3 } } }),
          ],
        },
      },
      {
        id: 'cooking',
        text: () => ({ title: 'They win a televised cooking contest', detail: 'Their grandmother’s recipe beats forty professionals. Strangers start sending them messages.' }),
        effects: { savings: 5000, stats: { confidence: 8, mood: 8, social: 4 } },
        followUps: [{ id: 'passion-calls', factor: 2, years: 3 }],
      },
      {
        id: 'sport',
        text: (s) => ({ title: s.age < 18 ? 'They win a regional championship' : 'They win an amateur race against all expectations', detail: 'Months of early mornings, and one afternoon where everything works.' }),
        effects: { stats: { confidence: 7, health: 4, mood: 6 } },
      },
    ],
  },

  {
    id: 'chance-encounter',
    label: 'a chance encounter',
    category: 'unexpected',
    domain: 'career',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [18, 75],
    attributes: ['social', 'luck'],
    photo: ['travel-flight', 'everyday-coffee', 'city-street'],
    eligible: (s) => s.track !== 'school',
    weight: (s) => 0.012 + t(s.traits.social) * 0.008,
    scenarios: [
      {
        id: 'delayed-flight',
        text: (_s, _c, cast) => ({ title: 'Five hours stuck in an airport with a stranger', detail: `A delayed flight, a shared table, and ${cast.fresh()}, who turns out to run a company in exactly the field they daydream about. "Send me an email," they say.` }),
        dilemma: {
          shape: 'follow-up-or-not',
          prompt: 'Do they send the email?',
          options: [
            option({ id: 'email', label: 'Send it the next morning', summary: 'Nothing to lose but some pride.', possibilities: ['A job offer', 'A polite non-reply'], affinity: (s) => t(s.traits.confidence) * 60 + t(s.traits.curiosity) * 30, apply: (ctx, r, c) => { if (r.chance(goodOdds(0.4, ctx.state.traits.luck))) { ctx.state.flags.mentor ??= ctx.state.age; ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.4, title: 'The stranger becomes a mentor', detail: 'One email becomes coffee, then advice, then an introduction that matters.' }); } }, followUps: [{ id: 'career-pivot', factor: 2, years: 3 }] }),
            option({ id: 'not', label: 'Let it stay a good conversation', summary: 'Some meetings are just meetings.', possibilities: ['Nothing changes'], affinity: (s) => (100 - s.traits.confidence) * 0.6, effects: { stats: { motivation: -2 } }, followUps: [{ id: 'road-not-taken', factor: 1.3, years: 5 }] }),
          ],
        },
      },
      {
        id: 'train-seat',
        text: (_s, _c, cast) => ({ title: 'A conversation on a train', detail: `${cast.fresh()}, an older woman with a sketchbook, asks what they would do if money did not matter. They answer without thinking, and are surprised by what they say.` }),
        effects: { stats: { growth: 4, motivation: 6 } },
        followUps: [{ id: 'passion-calls', factor: 1.6, years: 3 }, { id: 'career-pivot', factor: 1.4, years: 3 }],
      },
    ],
  },

  {
    id: 'public-recognition',
    label: 'public recognition',
    category: 'unexpected',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [16, 85],
    attributes: ['luck', 'empathy'],
    photo: ['celebration-concert', 'portrait-gaze'],
    once: true,
    eligible: () => true,
    weight: (s) => 0.004 + s.level * 0.0006 + t(s.traits.empathy) * 0.003,
    scenarios: [
      {
        id: 'local-hero',
        text: () => ({ title: 'Recognised for helping in an emergency', detail: 'They pulled a child from a canal without thinking. The local paper prints their photo; the mayor shakes their hand.' }),
        effects: { stats: { confidence: 8, mood: 8, social: 6 } },
      },
      {
        id: 'industry-award',
        when: (s) => working(s),
        text: () => ({ title: 'An industry award', detail: 'Their peers vote for them. Their speech is too long and everyone forgives them.' }),
        effects: { stats: { confidence: 6, satisfaction: 6 } },
        followUps: [{ id: 'lucrative-offer', factor: 2, years: 2 }],
      },
      {
        id: 'volunteer-honour',
        when: (s) => s.age > 40,
        text: () => ({ title: 'Honoured for years of volunteering', detail: 'Two decades of Saturdays at the community centre, noticed at last.' }),
        effects: { stats: { mood: 6, growth: 5, social: 5 } },
      },
    ],
  },

  {
    id: 'hidden-talent',
    label: 'discovering an unexpected talent',
    category: 'personal',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [20, 78],
    attributes: ['curiosity'],
    photo: ['portrait-gaze', 'celebration-concert'],
    once: true,
    eligible: (s) => s.flags.talent === undefined,
    weight: (s) => 0.008 + t(s.traits.curiosity) * 0.006,
    scenarios: [
      {
        id: 'pottery',
        text: () => ({ title: 'A pottery class reveals a gift', detail: 'The instructor stops beside their wheel and calls the class over. "Have you really never done this before?"' }),
        apply: (ctx) => { ctx.state.flags.talent = ctx.state.age; ctx.state.interests++; },
        effects: { stats: { mood: 6, growth: 6 } },
      },
      {
        id: 'languages',
        text: () => ({ title: 'They have an ear for languages', detail: 'Six months of a free app and they are holding real conversations. A friend asks them to interpret at a meeting.' }),
        apply: (ctx) => { ctx.state.flags.talent = ctx.state.age; ctx.state.interests++; },
        effects: { stats: { confidence: 5, growth: 6 } },
        followUps: [{ id: 'opportunity-abroad', factor: 1.8, years: 4 }],
      },
      {
        id: 'voice',
        text: () => ({ title: 'They can sing', detail: 'Pushed onto a karaoke stage at a wedding, they silence the room.' }),
        apply: (ctx) => { ctx.state.flags.talent = ctx.state.age; ctx.state.interests++; },
        effects: { stats: { confidence: 8, social: 4 } },
        followUps: [{ id: 'passion-calls', factor: 1.8, years: 4 }],
      },
    ],
  },

  {
    id: 'first-home-chance',
    label: 'a chance to buy a home',
    category: 'financial',
    domain: 'money',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [24, 60],
    attributes: ['thrift', 'risk'],
    photo: ['solitude-house', 'lake-cabin', 'architecture-towers'],
    once: true,
    eligible: (s) => !s.home && s.savings > 18000 && s.income > 25000,
    weight: () => 0.05,
    scenarios: [
      {
        id: 'stretch',
        text: (_s, _c, cast) => ({ title: 'The flat they love comes up for sale', detail: `It is ${k$(cast.money(30000, 70000))} over what they planned. The estate agent says there are three other offers.` }),
        dilemma: {
          shape: 'stretch-or-wait',
          prompt: 'Do they bid?',
          options: [
            option({ id: 'stretch', label: 'Stretch and buy it', summary: 'A big mortgage on a home they love.', possibilities: ['A home of their own', 'Tight years', 'Rising value'], affinity: (s) => t(s.traits.risk) * 50 + t(s.traits.attachment) * 30, apply: (ctx, _r, c) => { const s = ctx.state; const price = Math.round(s.income * 5.5); const deposit = Math.min(s.savings, price * 0.15); s.savings -= deposit; s.home = { value: price, mortgage: price - deposit }; s.flags.homeOwner = s.age; ctx.emit({ kind: 'milestone', domain: 'money', cause: c, tone: 'positive', weight: 0.55, title: 'Buys a home', detail: 'The keys, and a mortgage statement they read twice.' }); } }),
            option({ id: 'wait', label: 'Keep saving and wait', summary: 'Prices might fall; they might not.', possibilities: ['A better deal later', 'Being priced out'], affinity: (s) => t(s.traits.thrift) * 60 + (100 - s.traits.risk) * 0.3, effects: { stats: { thrift: 2, stress: 2 } } }),
            option({ id: 'rent', label: 'Keep renting and invest instead', summary: 'Freedom to move, money working elsewhere.', possibilities: ['Flexibility', 'No property wealth'], affinity: (s) => t(s.traits.independence) * 50 + t(s.traits.curiosity) * 20, effects: { stats: { stress: -3 } } }),
          ],
        },
      },
    ],
  },
];

