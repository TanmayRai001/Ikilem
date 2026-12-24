import { ability, goodOdds } from '../../context';
import { titleFor } from '../../careers';
import { clamp } from '../../math';
import { foundCompany, joinCompany, marry } from './milestones';
import { employed, option, t, together } from './helpers';
import type { SimContext } from '../../context';
import type { Return } from './returns';
import type { LifeState } from '../../types';

/**
 * Library v8: ten more archetypes that can return, mostly in work and
 * relationships, where the same kind of moment comes round again with more
 * behind it. Same rules as v7: a return scenario needs an earlier occurrence.
 * An archetype may also return with an original scenario it has not used yet.
 */
const happened = (id: string) => (s: LifeState) => (s.history.count[id] ?? 0) > 0;
/** Written for the second time, so preferred over an original scenario left unused. */
const weight = () => 2;

const promote = (ctx: SimContext, by = 1) => {
  const s = ctx.state;
  s.level = Math.min(10, s.level + by);
  s.title = titleFor(s);
};

export const RETURNS_V8: Record<string, Return> = {
  'startup-invitation': {
    cooldown: 10,
    scenarios: [
      {
        id: 'one-more-company',
        weight,
        when: happened('startup-invitation'),
        text: (s, _c, cast) => ({
          title: s.flags.priorLevel !== undefined ? 'The itch to build something comes back' : 'Another chance to start something',
          detail:
            s.flags.priorLevel !== undefined
              ? `They swore they were done with payrolls and sleepless nights. Then ${cast.person('colleague')} describes a problem nobody has solved, and they cannot stop thinking about it.`
              : `They let the last chance go by. ${cast.person('colleague')} has a new idea, a first customer and an empty chair.`,
        }),
        dilemma: {
          shape: 'build-again',
          prompt: 'Do they start a company at this point in their life?',
          options: [
            option({ id: 'found', label: 'Start it, with a limit on what they risk', summary: 'A fifth of their savings and not a penny more.', possibilities: ['Using everything they have learned', 'Hard years at a harder age', 'A sale one day'], affinity: (s) => t(s.traits.risk) * 60 + t(s.traits.independence) * 40 - s.children * 8, apply: (ctx, r, c, cast) => foundCompany(ctx, r, c, { share: 0.2, partner: cast.person('colleague') }) }),
            option({ id: 'back-it', label: 'Invest a little and advise', summary: 'Their money and their phone number, not their weekdays.', possibilities: ['A stake that pays', 'Money that never comes back'], affinity: (s) => t(s.traits.discipline) * 40 + Math.min(40, s.savings / 3000), effects: { savingsPct: [-0.12, 0.15], stats: { growth: 5, social: 3 } } }),
            option({ id: 'pass', label: 'Leave it to someone hungrier', summary: 'They know what it takes, and what it cost.', possibilities: ['Evenings that stay their own', 'Watching it succeed without them'], affinity: (s) => (100 - s.traits.risk) * 0.6 + s.stress * 0.3, effects: { stats: { stress: -3, steadiness: 2 } } }),
          ],
        },
      },
    ],
  },
  'lucrative-offer': {
    cooldown: 8,
    scenarios: [
      {
        id: 'last-big-offer',
        weight,
        when: (s) => happened('lucrative-offer')(s) && s.age >= 45,
        text: (_s, _c, cast) => ({ title: 'An offer they did not expect at their age', detail: `${cast.fresh()} runs a firm that wants experience more than energy. The pay is the best they have ever been offered, and the contract is for three years.` }),
        dilemma: {
          shape: 'money-late',
          prompt: 'Is the money worth starting again among strangers?',
          options: [
            option({ id: 'accept', label: 'Take the three years', summary: 'One last push, with an end date.', possibilities: ['A comfortable retirement', 'Being the outsider', 'Tiredness'], affinity: (s) => t(s.traits.ambition) * 60 + (s.savings < 60000 ? 30 : 0), apply: (ctx, r, c) => joinCompany(ctx, r, c, { raise: 1 }), lasting: [{ key: 'stress', amount: 2, years: 3 }] }),
            option({ id: 'part-time', label: 'Offer them two days a week', summary: 'Useful to them, survivable for everyone else.', possibilities: ['Extra income without the strain', 'Being politely forgotten'], affinity: (s) => t(s.traits.confidence) * 40 + t(s.traits.discipline) * 30, effects: { savings: [8000, 24000], stats: { stress: 3, confidence: 3 } } }),
            option({ id: 'decline', label: 'Say no and mean it', summary: 'They finally know what enough looks like.', possibilities: ['Peace', 'A thinner cushion later'], affinity: (s) => s.satisfaction * 0.5 + (100 - s.traits.ambition) * 0.4, effects: { stats: { satisfaction: 5, stress: -2 } } }),
          ],
        },
      },
    ],
  },
  'marriage-proposal': {
    cooldown: 8,
    scenarios: [
      {
        id: 'marry-again',
        weight,
        when: (s) => happened('marriage-proposal')(s) && s.flags.married !== undefined,
        text: (_s, _c, cast) => ({ title: `${cast.person('partner')} brings up marriage`, detail: `They have both heard these promises before. ${cast.person('partner')} says it carefully, washing up, without looking round: "I would do it again, with you."` }),
        dilemma: {
          shape: 'promise-again',
          prompt: 'Do they marry a second time?',
          options: [
            option({ id: 'marry', label: 'Marry, quietly', summary: 'Two witnesses and a good lunch.', possibilities: ['A steadier kind of love', 'Old fears returning'], affinity: (s) => s.relationship.quality + t(s.traits.attachment) * 30, apply: (ctx, _r, c) => marry(ctx, c, 'Two witnesses, a long lunch, and nobody pretending it is the first time.') }),
            option({ id: 'agreement', label: 'Marry, with everything written down first', summary: 'Houses, savings and what happens if it ends.', possibilities: ['Security for both', 'A romance that feels like a contract'], affinity: (s) => t(s.traits.thrift) * 50 + t(s.traits.discipline) * 30, effects: { savings: [-3000, -1000] }, apply: (ctx, _r, c) => { marry(ctx, c, 'The paperwork takes longer than the wedding. Both of them sleep better for it.'); ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 3); } }),
            option({ id: 'unmarried', label: 'Stay together without marrying', summary: 'Once was enough.', possibilities: ['Freedom inside a commitment', 'A disappointment that stays quiet'], affinity: (s) => t(s.traits.independence) * 60, effects: { stats: { quality: -4, independence: 2 } } }),
          ],
        },
      },
      {
        id: 'asked-again',
        weight,
        when: (s) => happened('marriage-proposal')(s) && s.flags.married === undefined,
        text: (_s, _c, cast) => ({ title: 'The question of marriage comes back', detail: `It was left unanswered once before. A hospital form asks for next of kin, and ${cast.person('partner')} does not know what to write.` }),
        dilemma: {
          shape: 'promise-again',
          prompt: 'Do they settle it this time?',
          options: [
            option({ id: 'settle', label: 'Marry this time', summary: 'Not a grand gesture. A decision.', possibilities: ['A question finally closed', 'Wondering why they waited'], affinity: (s) => s.relationship.quality + t(s.traits.attachment) * 30, apply: (ctx, _r, c) => marry(ctx, c, 'A weekday morning at the register office, and cake at home.') }),
            option({ id: 'papers', label: 'Sort out the legal side only', summary: 'Wills, next of kin, both names on everything.', possibilities: ['Protection without a ceremony', 'One of them wanting more'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.independence) * 30, effects: { savings: [-2000, -800], stats: { quality: 3, stress: -2 } } }),
            option({ id: 'leave-it', label: 'Leave it open', summary: 'It has worked so far.', possibilities: ['Nothing changing', 'A distance that grows'], affinity: (s) => t(s.traits.independence) * 50 + (100 - s.relationship.quality) * 0.4, effects: { stats: { quality: -6 } }, followUps: [{ id: 'unexpected-breakup', factor: 1.5, years: 3 }] }),
          ],
        },
      },
    ],
  },
  'passion-calls': {
    cooldown: 10,
    scenarios: [
      {
        id: 'unfinished-work',
        weight,
        when: (s) => happened('passion-calls')(s) && s.age >= 35,
        text: (_s, _c, cast) => ({ title: 'They find the work they never finished', detail: `Clearing a cupboard, they open a box from years ago. ${cast.person('friend')} looks through it in silence, then asks why they stopped.` }),
        dilemma: {
          shape: 'pick-it-up-again',
          prompt: 'What do they do with it now?',
          options: [
            option({ id: 'mornings', label: 'Give it an hour every morning', summary: 'Before work, before anyone else is awake.', possibilities: ['Finishing it at last', 'Another half-kept promise'], affinity: (s) => t(s.traits.discipline) * 60 + t(s.traits.curiosity) * 30, effects: { stats: { satisfaction: 7, growth: 6, stress: 2 } } }),
            option({ id: 'show', label: 'Show it to people', summary: 'Unfinished, as it is.', possibilities: ['Being seen', 'Silence'], affinity: (s) => t(s.traits.confidence) * 60, apply: (ctx, r, c) => { const s = ctx.state; const liked = r.chance(goodOdds(0.45, s.traits.luck)); s.satisfaction = clamp(s.satisfaction + (liked ? 10 : 1)); s.traits.confidence = clamp(s.traits.confidence + (liked ? 4 : -2)); ctx.emit({ kind: 'outcome', domain: 'growth', cause: c, tone: liked ? 'positive' : 'neutral', weight: 0.4, title: liked ? 'A small audience finds their work' : 'Few people notice', detail: liked ? 'A room over a café, thirty chairs, all taken.' : 'A handful of kind remarks. They are glad they did it anyway.' }); } }),
            option({ id: 'close', label: 'Close the box', summary: 'That was a different person.', possibilities: ['Peace with the past', 'A small ache'], affinity: (s) => (100 - s.traits.curiosity) * 0.6 + s.stress * 0.2, effects: { stats: { steadiness: 2, satisfaction: -2 } } }),
          ],
        },
      },
    ],
  },
  'major-promotion': {
    cooldown: 8,
    scenarios: [
      {
        id: 'top-job',
        weight,
        when: (s) => happened('major-promotion')(s) && s.level >= 4,
        text: (_s, _c, cast) => ({ title: 'The top job comes open', detail: `${cast.person('boss')} is leaving and has named them as the obvious successor. The board wants an answer before the announcement.` }),
        dilemma: {
          shape: 'top-or-enough',
          prompt: 'Do they want to run the place?',
          options: [
            option({ id: 'take', label: 'Take the job', summary: 'Everyone’s problems become theirs.', possibilities: ['Shaping something large', 'Loneliness at the top', 'Pay to match'], affinity: (s) => t(s.traits.ambition) * 70 + t(s.traits.confidence) * 40, effects: { stats: { stress: 9, confidence: 4, social: -3 } }, apply: (ctx) => promote(ctx, 2), followUps: [{ id: 'burnout-spiral', factor: 1.5, years: 4 }] }),
            option({ id: 'share', label: 'Propose sharing it with a colleague', summary: 'Two people, one job, fewer sleepless nights.', possibilities: ['A better balance', 'Blurred responsibility'], affinity: (s) => t(s.traits.empathy) * 40 + t(s.traits.social) * 40, effects: { stats: { stress: 4, social: 4 } }, apply: (ctx) => promote(ctx) }),
            option({ id: 'refuse', label: 'Back someone else for it', summary: 'They are good at their job and want to keep it.', possibilities: ['Respect', 'A new boss with other ideas'], affinity: (s) => (100 - s.traits.ambition) * 0.6 + s.satisfaction * 0.3, effects: { stats: { satisfaction: 5, stress: -2 } } }),
          ],
        },
      },
    ],
  },
  'inner-circle': {
    cooldown: 8,
    scenarios: [
      {
        id: 'their-name-on-it',
        weight,
        when: happened('inner-circle'),
        text: (_s, _c, cast) => ({ title: 'Someone influential wants to use their name', detail: `${cast.person('investor')} is setting up a foundation and wants them on the board. The cause is good. Where the money comes from is described as "complicated".` }),
        dilemma: {
          shape: 'reputation',
          prompt: 'Do they lend their name to it?',
          options: [
            option({ id: 'join', label: 'Join the board', summary: 'A good cause, and good company.', possibilities: ['Influence', 'Questions they cannot answer later'], affinity: (s) => t(s.traits.approval) * 50 + t(s.traits.ambition) * 40, effects: { stats: { social: 5, confidence: 3, stress: 3 } }, followUps: [{ id: 'unexpected-opportunity', factor: 1.8, years: 4 }] }),
            option({ id: 'ask', label: 'Ask to see the accounts first', summary: 'Polite, precise, and noted.', possibilities: ['An honest answer', 'The invitation going quiet'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.independence) * 30, apply: (ctx, r, c) => { const s = ctx.state; const open = r.chance(0.5); s.growth = clamp(s.growth + 4); if (open) s.social = clamp(s.social + 4); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: open ? 'positive' : 'neutral', weight: 0.35, title: open ? 'The accounts are in order' : 'The invitation is never mentioned again', detail: open ? 'They join with a clear conscience, and are listened to from the first meeting.' : 'They read about the foundation a year later, and are glad they asked.' }); } }),
            option({ id: 'refuse', label: 'Keep their name to themselves', summary: 'It took a long time to earn.', possibilities: ['A clean conscience', 'A cooler welcome next time'], affinity: (s) => t(s.traits.independence) * 60, effects: { stats: { independence: 2, social: -2 } } }),
          ],
        },
      },
    ],
  },
  'high-stakes-bet': {
    cooldown: 10,
    scenarios: [
      {
        id: 'buy-the-firm',
        weight,
        when: (s) => happened('high-stakes-bet')(s) && s.track === 'employee' && s.age >= 40 && s.savings > 30000,
        text: (_s, _c, cast) => ({ title: 'The owner offers to sell to the staff', detail: `The firm is for sale. ${cast.person('colleague')} and four others want to buy it together rather than see it broken up, and they need one more signature.` }),
        dilemma: {
          shape: 'own-a-share',
          prompt: 'Do they put their savings into the place they work?',
          options: [
            option({ id: 'buy', label: 'Buy in with the others', summary: 'Half their savings for a sixth of the firm.', possibilities: ['Owning what they build', 'Job and savings lost together'], affinity: (s) => t(s.traits.risk) * 60 + s.satisfaction * 0.4, apply: (ctx, r, c) => { const s = ctx.state; const win = r.chance(goodOdds(0.5 + ability(s) * 0.15, s.traits.luck)); s.savings = Math.round(s.savings * (win ? 1.6 : 0.6)); if (win) promote(ctx); else s.stress = clamp(s.stress + 8); ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: win ? 'positive' : 'negative', weight: 0.65, title: win ? 'The staff buyout works' : 'The firm struggles under its new owners', detail: win ? 'Three lean years, then a good one, then another.' : 'The debts were deeper than anyone was told. Much of their stake is gone.' }); } }),
            option({ id: 'work-on', label: 'Support it, but keep their money out', summary: 'Their labour, not their savings.', possibilities: ['A job that survives', 'No say in what comes next'], affinity: (s) => t(s.traits.thrift) * 60, effects: { stats: { satisfaction: 2, stress: 2 } } }),
            option({ id: 'leave', label: 'Take it as the moment to look elsewhere', summary: 'Someone new will own it. It need not own them.', possibilities: ['A fresh start', 'Missing the people'], affinity: (s) => (100 - s.satisfaction) * 0.6 + t(s.traits.independence) * 20, apply: (ctx, r, c) => joinCompany(ctx, r, c) }),
          ],
        },
      },
    ],
  },
  'old-flame': {
    cooldown: 10,
    scenarios: [
      {
        id: 'letters',
        weight,
        when: (s) => happened('old-flame')(s) && s.age >= 40,
        text: (s, _c, cast) => ({ title: `A parcel arrives from ${cast.person('ex')}`, detail: `Inside are their own letters, kept all these years, and a note: "I thought you should have these."${together(s) ? ` ${cast.person('partner')} asks who it is from.` : ''}` }),
        dilemma: {
          shape: 'the-past',
          prompt: 'What do they do with the letters?',
          options: [
            option({ id: 'read', label: 'Read every one', summary: 'Meet the person they used to be.', possibilities: ['Tenderness for their younger self', 'A sleepless night'], affinity: (s) => t(s.traits.curiosity) * 50 + t(s.traits.attachment) * 40, effects: { stats: { growth: 6, mood: -2 } } }),
            option({ id: 'write', label: 'Write back to say thank you', summary: 'A page, no more.', possibilities: ['A quiet ending', 'A reply'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { mood: 5, steadiness: 2 } } }),
            option({ id: 'burn', label: 'Let them go unread', summary: 'They remember enough.', possibilities: ['Lightness', 'Wondering what was in them'], affinity: (s) => t(s.traits.independence) * 50, effects: { stats: { independence: 2, stress: -2 } } }),
          ],
        },
      },
    ],
  },
  'regional-change': {
    cooldown: 6,
    scenarios: [
      {
        id: 'asked-to-speak',
        weight,
        when: (s) => happened('regional-change')(s) && s.age >= 30,
        text: (_s, c, cast) => ({ title: c.year.regional!.title, detail: `The place is changing again. ${cast.person('neighbour')} says someone who remembers the last time should speak for the street.` }),
        dilemma: {
          shape: 'speak-up',
          prompt: 'Do they take a part in what happens next?',
          options: [
            option({ id: 'lead', label: 'Stand for the residents’ committee', summary: 'Meetings, minutes and strong opinions.', possibilities: ['A say in the changes', 'Quarrels with neighbours'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.attachment) * 40, effects: { stats: { social: 8, confidence: 4, stress: 5 } } }),
            option({ id: 'help', label: 'Help in small ways', summary: 'Leaflets, lifts, a pot of soup.', possibilities: ['Knowing the neighbours', 'Little changing'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { social: 5, mood: 3 } } }),
            option({ id: 'watch', label: 'Watch from the window', summary: 'Places change. They always have.', possibilities: ['Calm', 'Feeling like a stranger there'], affinity: (s) => (100 - s.traits.social) * 0.6, effects: { stats: { social: -3, stress: -2 } } }),
          ],
        },
      },
    ],
  },
  'credit-stolen': {
    cooldown: 8,
    scenarios: [
      {
        id: 'credited-by-mistake',
        weight,
        when: (s) => happened('credit-stolen')(s) && employed(s) && s.level >= 2,
        text: (_s, _c, cast) => ({ title: 'This time, the credit comes to them', detail: `The directors praise them for an idea that belonged to ${cast.fresh()}, who joined last spring and is sitting at the end of the table, saying nothing.` }),
        dilemma: {
          shape: 'honesty-at-a-cost',
          prompt: 'Do they correct it?',
          options: [
            option({ id: 'correct', label: 'Correct it there and then', summary: 'Say the name, clearly.', possibilities: ['Loyalty they did not expect', 'A smaller bonus'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.confidence) * 30, effects: { stats: { satisfaction: 5, social: 4 } } }),
            option({ id: 'later', label: 'Put it right privately afterwards', summary: 'An email the next morning, copied to nobody.', possibilities: ['A quiet correction', 'A colleague who noticed the delay'], affinity: (s) => t(s.traits.approval) * 40 + (100 - s.traits.confidence) * 0.3, effects: { stats: { stress: 2 } } }),
            option({ id: 'accept', label: 'Accept the praise', summary: 'It was done to them once.', possibilities: ['A step up', 'Becoming what they resented'], affinity: (s) => t(s.traits.ambition) * 50 + (100 - s.traits.empathy) * 0.4, effects: { stats: { workConflict: 6, satisfaction: -4 } }, apply: (ctx, r) => { if (r.chance(0.4)) promote(ctx); } }),
          ],
        },
      },
    ],
  },
};
