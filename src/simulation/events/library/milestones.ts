import type { Rng } from '../../rng';
import type { SimContext } from '../../context';
import { ability, badOdds, goodOdds } from '../../context';
import { wealthOf } from '../../character';
import { clamp } from '../../math';
import { setTrack, titleFor } from '../../careers';
import { react } from '../resolve';
import type { LifeEventDef } from '../types';
import type { LifeState } from '../../types';
import { employed, k$, option, t } from './helpers';

/**
 * Turning points that used to be a fixed list of generic questions. Each is
 * now an archetype that only arises when the circumstances exist, with several
 * concrete situations of its own, each asking its own question.
 */

/* ---------------------------------------------------------------- shared consequences */

function enrol(ctx: SimContext, r: Rng, cause: string, o: { away?: boolean; partTime?: boolean; boost?: number } = {}) {
  const s = ctx.state;
  const admitted = s.flags.scholarship !== undefined || r.chance(goodOdds(0.2 + s.academics * 0.009 + (o.boost ?? 0), s.traits.luck));
  if (!admitted) {
    s.education = 'none';
    s.flags.notAdmitted = s.age;
    setTrack(s, 'entry', 0);
    s.traits.confidence = clamp(s.traits.confidence - 5);
    ctx.emit({ kind: 'outcome', domain: 'growth', tone: 'negative', weight: 0.55, cause, title: 'Not admitted to university', detail: 'The grades fall short. They take the first job they can find and tell everyone it was the plan.', factors: [{ kind: 'history', label: `School record (${Math.round(s.academics)}/100)` }] });
    return;
  }
  s.education = 'studying';
  s.studyYearsLeft = o.partTime ? 5 : r.chance(0.6) ? 3 : 4;
  setTrack(s, 'student', 0);
  if (o.partTime) s.stress = clamp(s.stress + 8);
  if (o.away) {
    s.family = clamp(s.family - 6);
    s.growth = clamp(s.growth + 6);
    s.traits.independence = clamp(s.traits.independence + 4);
  }
  const selective = r.chance(goodOdds(0.05 + (s.academics / 100) * 0.35, s.traits.luck));
  if (selective) s.flags.prestige = s.age;
  ctx.emit({ kind: 'outcome', domain: 'growth', tone: 'positive', weight: 0.5, cause, title: selective ? 'Admitted to a selective university' : o.partTime ? 'Starts a part-time degree' : 'Enrols at university', detail: selective ? 'A place that will matter on a CV for decades.' : o.partTime ? 'Lectures in the evening, work in the day. It will take longer.' : 'A good course at a solid institution.' });
}

function startWork(ctx: SimContext, r: Rng, cause: string, o: { level?: number; mentor?: boolean; supportFamily?: boolean } = {}) {
  const s = ctx.state;
  s.education = 'none';
  const outcome = o.mentor
    ? 'break'
    : r.weighted([
        { value: 'steady', weight: 0.5 },
        { value: 'struggle', weight: badOdds(0.28 + (wealthOf(s) === 'precarious' ? 0.1 : 0), s.traits.luck) },
        { value: 'break', weight: goodOdds(0.16 + t(s.traits.social) * 0.1, s.traits.luck) },
      ]);
  setTrack(s, 'entry', o.level ?? (outcome === 'break' ? 2 : outcome === 'struggle' ? 0 : 1));
  if (outcome === 'break') s.flags.mentor = s.age;
  if (o.supportFamily) {
    s.family = clamp(s.family + 8);
    s.household.wealth = clamp(s.household.wealth + 6);
    s.flags.supportedFamily = s.age;
  }
  ctx.emit({
    kind: 'outcome', domain: 'career', cause, tone: outcome === 'struggle' ? 'negative' : 'positive', weight: 0.45,
    title: outcome === 'break' ? 'Lands a job with someone who invests in them' : outcome === 'struggle' ? 'Only low-paid, unstable work is on offer' : 'Finds steady work',
    detail: outcome === 'break' ? 'A manager who believes in them changes the pace of everything.' : outcome === 'struggle' ? 'Short contracts and early shifts. Saving is hard.' : 'Regular pay and a routine.',
  });
}

export function joinCompany(ctx: SimContext, r: Rng, cause: string, o: { prestige?: number; raise?: number } = {}) {
  const s = ctx.state;
  const already = s.track === 'employee';
  const prestige = r.chance(goodOdds(0.1 + ability(s) * 0.3 + (o.prestige ?? 0), s.traits.luck));
  const hired = already || r.chance(goodOdds(0.75 + ability(s) * 0.2 - ctx.year.recession * 0.3, s.traits.luck));
  const level = Math.max(s.level, (s.education === 'degree' ? 1 : 0) + (prestige ? 1 : 0)) + (o.raise ?? 0);
  setTrack(s, hired ? 'employee' : 'between', level);
  if (prestige && hired) s.flags.prestige = s.age;
  s.satisfaction = 60;
  ctx.emit({ kind: 'outcome', domain: 'career', cause, tone: hired ? 'positive' : 'negative', weight: 0.5, title: !hired ? 'The offer falls through' : prestige ? 'Joins a prestigious firm' : `Starts as ${s.title.toLowerCase()}`, detail: !hired ? 'A hiring freeze. They keep searching.' : prestige ? 'Demanding, well-paid and a name that opens doors.' : 'A new employer and a clear next step.' });
}

export function foundCompany(ctx: SimContext, r: Rng, cause: string, o: { share?: number; partner?: string } = {}) {
  const s = ctx.state;
  s.flags.priorLevel = s.level;
  const invested = Math.round(s.savings * (o.share ?? 0.75));
  s.savings -= invested;
  const borrowed = s.traits.risk > 55 ? Math.round(r.range(8000, 30000) / 1000) * 1000 : 0;
  s.debt += borrowed;
  setTrack(s, 'founder', 1);
  if (s.expectation > 40) s.flags.ownPath ??= s.age;
  if (o.partner) s.people.cofounder = o.partner;
  s.venture = { stage: 'early', years: 0, value: 40000 + invested + borrowed };
  s.title = titleFor(s);
  ctx.emit({ kind: 'outcome', domain: 'career', cause, tone: 'mixed', weight: 0.5, title: o.partner ? `Founds a company with ${o.partner}` : 'Founds a company', detail: borrowed ? `They put in ${k$(invested)} of savings and borrow ${k$(borrowed)} more.` : `They put in ${k$(invested)} and give themselves a year to prove it.` });
}

export const marry = (ctx: SimContext, cause: string, detail: string) => {
  const s = ctx.state;
  s.relationship.status = 'married';
  s.relationship.quality = clamp(s.relationship.quality + 6);
  s.flags.married = s.age;
  ctx.emit({ kind: 'outcome', domain: 'relationships', cause, tone: 'positive', weight: 0.6, title: 'Marries', detail });
};

const leaveRelationship = (ctx: SimContext, cause: string, title: string, detail: string) => {
  const s = ctx.state;
  s.relationship = { status: 'single', quality: 0, years: 0 };
  s.stress = clamp(s.stress + 10);
  const ev = ctx.emit({ kind: 'outcome', domain: 'relationships', cause, tone: 'negative', weight: 0.6, title, detail });
  react(ctx, ev, 0.5);
};

const parents = (s: LifeState) => (s.household.parentsTogether ? 'their parents' : 'their mother');

/* ---------------------------------------------------------------- archetypes */

export const MILESTONE_EVENTS: LifeEventDef[] = [
  {
    id: 'school-ends',
    label: 'the end of school',
    category: 'personal',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [18, 19],
    attributes: ['intelligence', 'curiosity', 'approval'],
    photo: ['ambition-graduation', 'ambition-start', 'portrait-young'],
    once: true,
    milestone: true,
    eligible: (s) => s.education === 'school',
    weight: () => 1,
    scenarios: [
      {
        id: 'offer-far-away',
        when: (s) => s.academics >= 55 && s.flags.scholarship === undefined,
        weight: (s) => 1 + t(s.academics),
        text: (s, _c, cast) => ({ title: 'A university place in another city', detail: `An offer arrives from a university five hours away. ${cast.person('friend')}, their closest friend, is staying local. ${s.family > 60 ? 'Home has always been the centre of things.' : 'Home has not always been easy.'}` }),
        dilemma: {
          shape: 'leave-or-stay',
          prompt: 'Do they leave home for the place far away?',
          options: [
            option({ id: 'university', label: 'Take the place and move away', summary: 'A new city, a selective course, a longer way home.', possibilities: ['A wider world', 'Homesickness in the first year', 'Debt', 'Friends for life'], affinity: (s) => t(s.traits.curiosity) * 80 + t(s.traits.independence) * 50 - s.family * 0.3 + s.expectation * 0.3, effects: { stats: { independence: 2 } }, apply: (ctx, r, c) => enrol(ctx, r, c, { away: true, boost: 0.15 }) }),
            option({ id: 'local', label: 'Study locally instead', summary: 'A less prestigious course, but home and old friends close by.', possibilities: ['A cheaper degree', 'Staying close to family', 'Wondering about the other place'], affinity: (s) => s.family * 0.6 + t(s.traits.attachment) * 60, effects: { stats: { family: 4 } }, apply: (ctx, r, c) => enrol(ctx, r, c, { boost: 0.25 }) }),
            option({ id: 'work', label: 'Turn it down and start working', summary: 'Earn now; the offer will not wait.', possibilities: ['Savings and independence early', 'Fewer doors later', 'Returning to study one day'], affinity: (s) => t(s.traits.risk) * 40 + (wealthOf(s) === 'precarious' ? 60 : 0), apply: (ctx, r, c) => startWork(ctx, r, c) }),
          ],
        },
      },
      {
        id: 'scholarship-choice',
        when: (s) => s.flags.scholarship !== undefined,
        weight: () => 3,
        text: (_s, _c, cast) => ({ title: 'A full scholarship is on the table', detail: `The scholarship covers everything, on one condition: a course in engineering or medicine. ${cast.person('mentor')}, the teacher who pushed them to apply, is thrilled.` }),
        dilemma: {
          shape: 'security-or-calling',
          prompt: 'Whose choice of course will it be?',
          options: [
            option({ id: 'university', label: 'Accept the scholarship and the course', summary: 'Free, prestigious, and not quite their choice.', possibilities: ['A debt-free degree', 'A career they did not pick', 'Discovering they love it after all'], affinity: (s) => s.expectation * 0.6 + t(s.traits.discipline) * 50 + t(s.traits.approval) * 30, apply: (ctx, r, c) => { ctx.state.flags.livingExpectations ??= ctx.state.age; enrol(ctx, r, c, { boost: 0.4 }); } }),
            option({ id: 'own-course', label: 'Decline it and study what they love', summary: 'Their own subject, paid for with loans.', possibilities: ['Debt', 'Work that fits them', 'Disappointing their mentor'], affinity: (s) => t(s.traits.independence) * 70 + t(s.traits.curiosity) * 40, apply: (ctx, r, c) => { const s = ctx.state; delete s.flags.scholarship; s.flags.ownPath ??= s.age; enrol(ctx, r, c); } }),
            option({ id: 'work', label: 'Defer and work for a year first', summary: 'The offer may not survive the wait.', possibilities: ['Clarity about what they want', 'Losing the scholarship'], affinity: (s) => t(s.traits.risk) * 40, apply: (ctx, r, c) => { const s = ctx.state; delete s.flags.scholarship; s.flags.gapYear = s.age; startWork(ctx, r, c); } }),
          ],
        },
      },
      {
        id: 'family-needs-income',
        when: (s) => s.household.wealth < 40 || s.caregiving > 25,
        weight: (s) => 1 + (40 - s.household.wealth) / 20,
        text: (s) => ({ title: 'The household needs another income', detail: `${parents(s).replace(/^./, (c) => c.toUpperCase())} have been working double shifts. Nobody says it out loud, but a wage would change everything at home.` }),
        dilemma: {
          shape: 'self-or-family',
          prompt: 'What do they do after school?',
          options: [
            option({ id: 'work', label: 'Work full-time and help at home', summary: 'Their pay goes into the household.', possibilities: ['A family that gets by', 'Their own plans on hold', 'Resentment, or pride'], affinity: (s) => t(s.traits.attachment) * 70 + t(s.traits.empathy) * 40, apply: (ctx, r, c) => startWork(ctx, r, c, { supportFamily: true }) }),
            option({ id: 'part-time', label: 'Work by day, study part-time', summary: 'Both, slowly, and tired.', possibilities: ['A degree in five years', 'Exhaustion', 'Dropping out'], affinity: (s) => t(s.traits.discipline) * 70 + t(s.traits.ambition) * 30, apply: (ctx, r, c) => { ctx.state.household.wealth = clamp(ctx.state.household.wealth + 3); enrol(ctx, r, c, { partTime: true }); } }),
            option({ id: 'university', label: 'Go to university full-time on loans', summary: 'Their future first; the family will manage.', possibilities: ['More options later', 'Guilt', 'Heavy debt'], affinity: (s) => t(s.traits.ambition) * 60 + t(s.traits.independence) * 40, apply: (ctx, r, c) => { ctx.state.family = clamp(ctx.state.family - 6); enrol(ctx, r, c); } }),
          ],
        },
      },
      {
        id: 'apprenticeship',
        when: (s) => s.academics < 65,
        weight: (s) => 1 + (65 - s.academics) / 30,
        text: (_s, _c, cast) => ({ title: 'An apprenticeship offer', detail: `${cast.fresh()}, who runs a workshop across town, saw them at a school fair and offers a paid apprenticeship. University applications close the same week.` }),
        dilemma: {
          shape: 'path-fork',
          prompt: 'Which way do they go?',
          options: [
            option({ id: 'apprentice', label: 'Take the apprenticeship', summary: 'A trade, a wage and someone to learn from.', possibilities: ['A skilled trade', 'A mentor', 'A narrower path'], affinity: (s) => t(s.traits.discipline) * 50 + (100 - s.academics) * 0.5, apply: (ctx, r, c) => startWork(ctx, r, c, { mentor: true, level: 2 }) }),
            option({ id: 'university', label: 'Apply to university anyway', summary: 'A long shot with their grades.', possibilities: ['A surprising admission', 'Rejection'], affinity: (s) => s.expectation * 0.5 + t(s.traits.ambition) * 40, apply: (ctx, r, c) => enrol(ctx, r, c) }),
            option({ id: 'travel', label: 'Travel and work abroad for a year', summary: 'Decide later, somewhere else.', possibilities: ['Independence', 'Coming back with no plan', 'A new direction'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.risk) * 30, apply: (ctx, r, c) => { const s = ctx.state; s.flags.gapYear = s.age; s.growth = clamp(s.growth + 10); s.traits.independence = clamp(s.traits.independence + 6); startWork(ctx, r, c, { level: 0 }); } }),
          ],
        },
      },
      {
        id: 'parents-have-chosen',
        when: (s) => s.expectation > 50,
        weight: (s) => s.expectation / 40,
        text: (s) => ({ title: `${parents(s).replace(/^./, (c) => c.toUpperCase())} have chosen a course`, detail: 'Law, accounting or medicine; the forms are already filled in. It is said kindly, and it is not really a question.' }),
        dilemma: {
          shape: 'expectations',
          prompt: 'How do they answer?',
          options: [
            option({ id: 'university', label: "Follow their parents' choice", summary: 'Peace at home, a respectable path.', possibilities: ['Pride at home', 'A career that may not fit', 'Questions later in life'], affinity: (s) => t(s.traits.approval) * 70 + t(s.traits.attachment) * 40, apply: (ctx, r, c) => { ctx.state.flags.livingExpectations ??= ctx.state.age; enrol(ctx, r, c, { boost: 0.1 }); } }),
            option({ id: 'own-course', label: 'Study their own subject', summary: 'University, but on their terms.', possibilities: ['A strained summer', 'Work they care about'], affinity: (s) => t(s.traits.independence) * 60 + t(s.traits.curiosity) * 40, apply: (ctx, r, c) => { const s = ctx.state; s.flags.ownPath ??= s.age; s.family = clamp(s.family - 6); enrol(ctx, r, c); } }),
            option({ id: 'work', label: 'Refuse university altogether', summary: 'Start working and find their own way.', possibilities: ['A rift at home', 'Freedom', 'Proving everyone wrong, or not'], affinity: (s) => t(s.traits.independence) * 50 + t(s.traits.risk) * 40 - t(s.traits.approval) * 40, apply: (ctx, r, c) => { const s = ctx.state; s.flags.ownPath ??= s.age; s.family = clamp(s.family - 12); s.expectation = clamp(s.expectation - 10); startWork(ctx, r, c); } }),
          ],
        },
      },
      {
        id: 'undecided',
        text: () => ({ title: 'School ends', detail: 'Exams are over. Friends are scattering in every direction, and nobody seems to know what they are doing.' }),
        dilemma: {
          shape: 'path-fork',
          prompt: 'What comes next?',
          options: [
            option({ id: 'university', label: 'Apply for a degree', summary: 'Three or four years of study, funded partly by debt.', possibilities: ['Graduates', 'Drops out partway', 'Graduates into a downturn'], affinity: (s) => s.academics * 0.9 + t(s.traits.curiosity) * 50 + s.expectation * 0.4 + (wealthOf(s) === 'affluent' ? 40 : 0), apply: (ctx, r, c) => enrol(ctx, r, c) }),
            option({ id: 'work', label: 'Start working', summary: 'Earn immediately and learn on the job.', possibilities: ['Saves early', 'Stuck in low pay', 'Finds a mentor'], affinity: (s) => (100 - s.academics) * 0.5 + t(s.traits.risk) * 40 + (wealthOf(s) === 'precarious' ? 50 : 0), apply: (ctx, r, c) => startWork(ctx, r, c) }),
          ],
        },
      },
    ],
  },

  {
    id: 'late-university',
    label: 'a second chance at education',
    category: 'career',
    domain: 'growth',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'circumstance',
    ages: [20, 50],
    attributes: ['curiosity', 'discipline'],
    photo: ['portrait-arch', 'work-code'],
    eligible: (s) => s.education === 'none' && s.track !== 'retired',
    weight: (s) => 0.006 + (s.flags.gapYear !== undefined ? 0.05 : 0) + (s.flags.notAdmitted !== undefined ? 0.015 : 0) + t(s.traits.curiosity) * 0.01,
    scenarios: [
      {
        id: 'employer-sponsors',
        when: (s) => employed(s) && s.level >= 1,
        text: (s, _c, cast) => ({ title: 'Their employer offers to pay for a degree', detail: `${cast.person('boss')} has noticed them. The company will fund a part-time degree, if they commit to staying for ${s.age < 30 ? 'three' : 'four'} years afterwards.` }),
        dilemma: {
          shape: 'invest-in-self',
          prompt: 'Do they commit years of evenings to a free degree?',
          options: [
            option({ id: 'accept', label: 'Accept and study at night', summary: 'A degree for free, and a long commitment.', possibilities: ['A promotion after graduating', 'Burnout', 'Feeling tied down'], affinity: (s) => t(s.traits.discipline) * 70 + t(s.traits.ambition) * 40, apply: (ctx, r, c) => { ctx.state.flags.scholarship = ctx.state.age; enrol(ctx, r, c, { partTime: true, boost: 0.5 }); } }),
            option({ id: 'decline', label: 'Decline; keep their freedom', summary: 'No strings, no degree.', possibilities: ['Mobility', 'A ceiling later'], affinity: (s) => t(s.traits.independence) * 60 + t(s.traits.risk) * 30, effects: { stats: { independence: 2 } }, followUps: [{ id: 'road-not-taken', factor: 1.3, years: 6 }] }),
          ],
        },
      },
      {
        id: 'mature-student',
        text: (s) => ({ title: 'The idea of studying comes back', detail: `At ${s.age}, a short evening course reminds them how much they liked learning. A university runs an access programme for adults.` }),
        dilemma: {
          shape: 'invest-in-self',
          prompt: 'Do they go back to study?',
          options: [
            option({ id: 'enrol', label: 'Enrol as a mature student', summary: 'Years of study, less income, a new start.', possibilities: ['A degree and a new career', 'Financial strain', 'Feeling out of place'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.ambition) * 30 - s.children * 15, apply: (ctx, r, c) => enrol(ctx, r, c, { partTime: ctx.state.children > 0, boost: 0.3 }) }),
            option({ id: 'course', label: 'Take short courses instead', summary: 'Learning without the upheaval.', possibilities: ['New skills', 'No formal qualification'], affinity: (s) => t(s.traits.discipline) * 40 + s.children * 15, effects: { stats: { growth: 6, motivation: 5 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'startup-invitation',
    label: 'a chance to start something',
    category: 'career',
    domain: 'career',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [21, 58],
    attributes: ['risk', 'confidence', 'independence'],
    photo: ['work-code', 'ambition-start', 'work-office'],
    eligible: (s) => (employed(s) || s.track === 'between') && s.education !== 'studying',
    weight: (s) => 0.004 + t(s.traits.risk) * 0.012 + t(s.traits.curiosity) * 0.005 + (s.social > 60 ? 0.004 : 0) + (s.flags.automated !== undefined ? 0.015 : 0),
    scenarios: [
      {
        id: 'friend-cofounder',
        weight: (s) => 0.5 + s.social / 60,
        text: (_s, _c, cast) => { const f = cast.person('friend'); return { title: `${f} wants them as a co-founder`, detail: `${f} has a prototype, a small grant and a spare desk. "I need someone I trust," they say, "and I need an answer by Friday."` }; },
        dilemma: {
          shape: 'leap-or-stay',
          prompt: 'Do they join?',
          options: [
            option({ id: 'join', label: 'Quit and co-found the company', summary: 'Half the risk, half the company, a friendship at stake.', possibilities: ['Building something real', 'Falling out with their friend', 'Losing their savings', 'An acquisition years later'], affinity: (s) => t(s.traits.risk) * 80 + t(s.traits.confidence) * 40 + s.social * 0.3, apply: (ctx, r, c, cast) => foundCompany(ctx, r, c, { share: 0.4, partner: cast.person('friend') }) }),
            option({ id: 'evenings', label: 'Help in the evenings, keep the job', summary: 'Advice and weekends, not a resignation letter.', possibilities: ['A small stake', 'Exhaustion', 'Regret if it takes off'], affinity: (s) => t(s.traits.discipline) * 50 + (100 - s.traits.risk) * 0.3, effects: { stats: { stress: 6, growth: 4 } }, apply: (ctx) => { ctx.state.flags.sideStake = ctx.state.age; } }),
            option({ id: 'decline', label: 'Wish them luck and decline', summary: 'Stability over a shared gamble.', possibilities: ['Security', 'Watching from a distance'], affinity: (s) => (100 - s.traits.risk) * 0.8 + s.children * 15, effects: { stats: { stress: -2 } }, followUps: [{ id: 'road-not-taken', factor: 1.4, years: 6 }] }),
          ],
        },
      },
      {
        id: 'investor-interest',
        when: (s) => s.level >= 2 || s.education === 'degree',
        text: (_s, _c, cast) => ({ title: 'An investor likes their idea', detail: `They mention an idea at a dinner. ${cast.person('investor')}, who invests for a living, calls the next morning offering ${k$(cast.money(80000, 250000))} for a stake.` }),
        dilemma: {
          shape: 'sell-or-build',
          prompt: 'Do they take the money and build it?',
          options: [
            option({ id: 'build', label: 'Take the investment and go full-time', summary: 'Someone else’s money, their own idea, a clock ticking.', possibilities: ['Rapid growth', 'Investor pressure', 'Failure'], affinity: (s) => t(s.traits.risk) * 70 + t(s.traits.ambition) * 50, apply: (ctx, r, c) => { foundCompany(ctx, r, c, { share: 0.2 }); if (ctx.state.venture) ctx.state.venture.value += 120000; } }),
            option({ id: 'bootstrap', label: 'Decline the money; build it slowly on the side', summary: 'Full control, slow progress.', possibilities: ['A small profitable business', 'The idea fading'], affinity: (s) => t(s.traits.independence) * 70 + t(s.traits.thrift) * 30, effects: { stats: { stress: 5, growth: 5 } }, apply: (ctx) => { ctx.state.flags.sideStake = ctx.state.age; } }),
            option({ id: 'decline', label: 'Let the idea go', summary: 'It was only an idea.', possibilities: ['No risk', 'A "what if" that lingers'], affinity: (s) => (100 - s.traits.risk) * 0.8, apply: (ctx) => { ctx.state.flags.regret ??= ctx.state.age; } }),
          ],
        },
      },
      {
        id: 'side-project-takes-off',
        when: (s) => s.interests >= 1 || s.traits.curiosity > 55,
        text: () => ({ title: 'A side project starts making money', detail: 'Something built for fun on weekends now has paying customers, and an inbox they cannot keep up with.' }),
        dilemma: {
          shape: 'leap-or-stay',
          prompt: 'Do they turn it into a business?',
          options: [
            option({ id: 'go', label: 'Quit and run it full-time', summary: 'Bet on something already working, a little.', possibilities: ['Growth', 'It plateaus without them noticing', 'Freedom'], affinity: (s) => t(s.traits.risk) * 60 + t(s.traits.independence) * 50, apply: (ctx, r, c) => foundCompany(ctx, r, c, { share: 0.3 }) }),
            option({ id: 'sell', label: 'Sell it to a bigger company', summary: 'A cheque now instead of a maybe later.', possibilities: ['A useful sum', 'Watching it grow under someone else'], affinity: (s) => t(s.traits.thrift) * 50 + (100 - s.traits.risk) * 0.4, effects: { savings: [15000, 70000], stats: { mood: 6 } } }),
            option({ id: 'hobby', label: 'Keep it small', summary: 'Pocket money and pleasure, not a career.', possibilities: ['Balance', 'Letting customers down'], affinity: (s) => (100 - s.traits.ambition) * 0.6, effects: { stats: { satisfaction: 4, growth: 3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'lucrative-offer',
    label: 'an unusually lucrative offer',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [23, 62],
    attributes: ['ambition', 'luck', 'intelligence'],
    photo: ['work-suit', 'architecture-towers', 'city-avenue'],
    eligible: (s) => employed(s) || s.track === 'between',
    weight: (s) => 0.008 + s.level * 0.003 + t(s.traits.ambition) * 0.01 + (s.flags.prestige !== undefined ? 0.01 : 0),
    scenarios: [
      {
        id: 'competitor-poaches',
        when: (s) => employed(s),
        text: (s, _c, cast) => ({ title: 'A competitor offers 40% more', detail: `A recruiter calls on behalf of a rival firm: more money, a bigger title, and a manager, ${cast.fresh()}, with a reputation for burning people out. ${s.satisfaction > 65 ? 'They like their current team.' : 'Their current job has gone stale.'}` }),
        dilemma: {
          shape: 'more-money-or-loyalty',
          prompt: 'Stay loyal, bargain, or jump ship?',
          options: [
            option({ id: 'accept', label: 'Take the offer', summary: 'More pay, a harder place.', possibilities: ['A bigger salary', 'Long hours', 'A step up the ladder'], affinity: (s) => t(s.traits.ambition) * 70 + (100 - s.satisfaction) * 0.4, apply: (ctx, r, c) => joinCompany(ctx, r, c, { raise: 1 }), lasting: [{ key: 'stress', amount: 3, years: 3, fade: true }] }),
            option({ id: 'counter', label: 'Use it to negotiate a raise', summary: 'Stay, if their employer matches.', possibilities: ['A raise', 'Damaged trust', 'Being shown the door'], affinity: (s) => t(s.traits.confidence) * 60 + s.satisfaction * 0.4, apply: (ctx, r, c) => { const s = ctx.state; if (r.chance(goodOdds(0.55, s.traits.luck))) { s.level = Math.min(10, s.level + 1); s.title = titleFor(s); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.35, title: 'Their employer matches the offer', detail: 'A raise and a new title.' }); } else { s.workConflict = clamp(s.workConflict + 15); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'negative', weight: 0.35, title: 'The bluff is called', detail: 'No raise, and an awkward chill with their manager.' }); } } }),
            option({ id: 'decline', label: 'Decline politely', summary: 'Loyalty and a life they know.', possibilities: ['Stability', 'Wondering'], affinity: (s) => s.satisfaction * 0.6 + t(s.traits.attachment) * 30, effects: { stats: { satisfaction: 3, attachment: 2 } } }),
          ],
        },
      },
      {
        id: 'prestige-firm',
        when: (s) => s.education === 'degree' || s.level >= 3,
        text: (_s, _c, cast) => ({ title: 'A prestigious firm comes calling', detail: `${cast.fresh()}, a partner at a famous firm, wants them on a new team. The salary is extraordinary; so are the hours.` }),
        dilemma: {
          shape: 'status-or-balance',
          prompt: 'Do they accept?',
          options: [
            option({ id: 'accept', label: 'Accept and go all in', summary: 'Status, money and very little else for a while.', possibilities: ['Wealth', 'A relationship under strain', 'Burnout'], affinity: (s) => t(s.traits.ambition) * 80 + t(s.traits.approval) * 30 - s.children * 12, apply: (ctx, r, c) => { joinCompany(ctx, r, c, { prestige: 0.6, raise: 1 }); ctx.state.flags.workaholic ??= ctx.state.age; }, followUps: [{ id: 'burnout-spiral', factor: 1.8, years: 4 }] }),
            option({ id: 'negotiate', label: 'Accept only with protected time', summary: 'Ask for a four-day week. They may say no.', possibilities: ['A rare balance', 'The offer withdrawn'], affinity: (s) => t(s.traits.confidence) * 50 + s.children * 15, apply: (ctx, r, c) => { if (r.chance(0.45)) joinCompany(ctx, r, c); else ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'neutral', weight: 0.3, title: 'The firm withdraws the offer', detail: '"We need people who are all in."' }); } }),
            option({ id: 'decline', label: 'Turn it down', summary: 'Their evenings are not for sale.', possibilities: ['A calmer life', 'A slower career'], affinity: (s) => (100 - s.traits.ambition) * 0.6 + s.children * 20, effects: { stats: { satisfaction: 3 } } }),
          ],
        },
      },
      {
        id: 'out-of-work-offer',
        when: (s) => s.track === 'between',
        text: (_s, _c, cast) => ({ title: 'An unexpected offer while out of work', detail: `${cast.person('colleague')}, a former colleague, recommends them for a well-paid contract. It starts Monday and is in a field they know nothing about.` }),
        dilemma: {
          shape: 'leap-or-stay',
          prompt: 'Do they step into an unfamiliar field for the money?',
          options: [
            option({ id: 'accept', label: 'Take the contract', summary: 'Money now, a steep learning curve.', possibilities: ['A new field', 'Struggling to keep up'], affinity: (s) => t(s.traits.curiosity) * 50 + (100 - s.savings / 1000) * 0.3, apply: (ctx, r, c) => joinCompany(ctx, r, c) }),
            option({ id: 'wait', label: 'Hold out for the right role', summary: 'Keep searching in their own field.', possibilities: ['The right job', 'A longer gap'], affinity: (s) => t(s.traits.discipline) * 40 + s.savings / 2000, effects: { stats: { stress: 5 } }, followUps: [{ id: 'long-unemployment', factor: 1.5, years: 2 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'marriage-proposal',
    label: 'a proposal',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'major',
    tone: 'positive',
    origin: 'circumstance',
    ages: [20, 75],
    attributes: ['attachment', 'empathy'],
    photo: ['relationship-together', 'relationship-dusk', 'family-embrace'],
    eligible: (s) => (s.relationship.status === 'partnered' || s.relationship.status === 'dating') && s.relationship.years >= 2,
    weight: (s) => 0.02 + s.relationship.quality * 0.0006 + { connection: 0.015, security: 0.01, achievement: -0.005, freedom: -0.01 }[s.value],
    scenarios: [
      {
        id: 'partner-proposes',
        weight: (s) => s.relationship.quality / 50,
        text: (s, _c, cast) => { const p = cast.person('partner'); return { title: `${p} proposes`, detail: `${s.relationship.years} years in, on an ordinary evening, ${p} asks them to marry them.` }; },
        dilemma: {
          shape: 'commit-or-wait',
          prompt: (_s, _c, cast) => `How do they answer ${cast.person('partner')}?`,
          options: [
            option({ id: 'yes', label: 'Say yes', summary: 'A wedding, a shared future.', possibilities: ['A lasting partnership', 'Children', 'Divorce later'], affinity: (s, p) => s.relationship.quality * 1.2 + (p.value === 'connection' ? 40 : 0), apply: (ctx, _r, c) => marry(ctx, c, 'A small wedding, a long dinner, and a shared name on the lease.') }),
            option({ id: 'not-yet', label: 'Ask for more time', summary: 'Not no; not yet.', possibilities: ['A stronger yes later', 'Hurt feelings'], affinity: (s) => (100 - s.relationship.quality) * 0.5 + t(s.traits.independence) * 40, effects: { stats: { quality: -8 } }, followUps: [{ id: 'unexpected-breakup', factor: 1.6, years: 2 }] }),
            option({ id: 'no', label: 'Say no, and end it', summary: 'They know it is not right.', possibilities: ['Relief', 'Grief', 'Someone else, later'], affinity: (s) => (100 - s.relationship.quality) * 0.9, apply: (ctx, _r, c) => leaveRelationship(ctx, c, 'Ends the relationship', 'They could not say yes, and they could not pretend.') }),
          ],
        },
      },
      {
        id: 'they-consider-proposing',
        when: (s) => s.relationship.quality > 55,
        text: (_s, _c, cast) => ({ title: 'They find themselves looking at rings', detail: `Walking past a jeweller with ${cast.person('friend')}, they stop. The question is not whether they love ${cast.person('partner')}, but whether they want this.` }),
        dilemma: {
          shape: 'commit-or-wait',
          prompt: 'Do they propose?',
          options: [
            option({ id: 'propose', label: 'Propose', summary: 'Ask, and hope.', possibilities: ['A yes', 'A gentle not yet'], affinity: (s) => s.relationship.quality + t(s.traits.confidence) * 30, apply: (ctx, r, c) => { if (r.chance(0.8)) marry(ctx, c, 'They say yes before the question is finished.'); else { ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 10); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.4, title: 'Their partner asks for time', detail: 'Not a no. It still stings.' }); } } }),
            option({ id: 'as-we-are', label: 'Keep things as they are', summary: 'Committed, unmarried, content.', possibilities: ['A partnership without paperwork', 'A conversation postponed'], affinity: (s, p) => t(s.traits.independence) * 50 + (p.value === 'freedom' ? 30 : 0), effects: { stats: { quality: -2, independence: 2 } } }),
          ],
        },
      },
      {
        id: 'children-question',
        when: (s) => s.age < 44 && s.children === 0,
        text: (_s, _c, cast) => ({ title: 'The children question', detail: `${cast.person('partner')} says it plainly: they want children, and soon. They are not sure they do.` }),
        dilemma: {
          shape: 'future-together',
          prompt: 'What do they tell their partner?',
          options: [
            option({ id: 'family', label: 'Marry and start a family', summary: 'Choose the life their partner wants, and maybe they want it too.', possibilities: ['Parenthood', 'A deeper bond', 'Resentment if it was not theirs'], affinity: (s) => t(s.traits.attachment) * 60 + s.relationship.quality * 0.6, apply: (ctx, _r, c) => { marry(ctx, c, 'They marry within the year, and start talking about names.'); ctx.state.flags.wantsChildren = ctx.state.age; } }),
            option({ id: 'honest', label: 'Be honest that they do not', summary: 'Say it, and see what the relationship can hold.', possibilities: ['A separation', 'A compromise', 'Relief'], affinity: (s) => t(s.traits.independence) * 50 + t(s.traits.empathy) * 30, apply: (ctx, r, c) => { if (r.chance(0.55)) leaveRelationship(ctx, c, 'They separate over the future', 'Neither is wrong. They want different lives.'); else { ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 6); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'mixed', weight: 0.35, title: 'They stay together, and agree to wait', detail: 'An honest answer, and a question left open.' }); } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'passion-calls',
    label: 'a calling',
    category: 'personal',
    domain: 'career',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [20, 65],
    attributes: ['curiosity', 'risk'],
    photo: ['portrait-silhouette', 'celebration-concert', 'portrait-gaze'],
    eligible: (s) => (employed(s) || s.track === 'between') && s.flags.passion === undefined && (s.flags.talent !== undefined || s.interests >= 1 || s.traits.curiosity > 62),
    weight: (s) => 0.004 + (s.flags.talent !== undefined ? 0.012 : 0) + Math.min(3, s.interests) * 0.002 + (100 - s.satisfaction) * 0.0001,
    scenarios: [
      {
        id: 'paid-commission',
        text: (_s, _c, cast) => ({ title: 'Someone wants to pay for their creative work', detail: `${cast.fresh()}, who runs a small gallery and studio, has seen their work and offers a paid commission, with more to come if it goes well.` }),
        dilemma: {
          shape: 'security-or-calling',
          prompt: 'How far do they take it?',
          options: [
            option({ id: 'full-time', label: 'Leave their job to do this full-time', summary: 'Uncertain income, meaningful work.', possibilities: ['A breakthrough', 'A loyal following', 'Years of struggle', 'Going back'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.risk) * 60 - s.children * 20, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.passion = s.age; s.flags.ownPath ??= s.age; s.flags.priorLevel = s.level; setTrack(s, 'creative', 1); s.satisfaction = clamp(s.satisfaction + 20); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.55, title: 'Leaves to make their own work', detail: 'Income falls sharply. Mornings feel different.' }); } }),
            option({ id: 'side', label: 'Take the commission, keep the job', summary: 'Nights and weekends.', possibilities: ['Extra income', 'Tiredness', 'A slow build'], affinity: (s) => t(s.traits.discipline) * 60, effects: { savings: [2000, 8000], stats: { growth: 6, stress: 5 } } }),
            option({ id: 'decline', label: 'Decline; it is only a hobby', summary: 'Keep it for pleasure.', possibilities: ['A quieter life', 'A door closing'], affinity: (s) => (100 - s.traits.risk) * 0.6, apply: (ctx) => { ctx.state.flags.secure = ctx.state.age; } }),
          ],
        },
      },
      {
        id: 'residency',
        when: (s) => s.flags.talent !== undefined || s.growth > 50,
        text: (_s, _c, cast) => ({ title: 'A residency abroad', detail: `They are offered a six-month funded residency in ${cast.pick(['Lisbon', 'Kyoto', 'Montreal', 'Tbilisi', 'Oaxaca'])}. Their employer will not hold the job.` }),
        dilemma: {
          shape: 'leave-or-stay',
          prompt: 'Do they give up a secure job for six months of making work?',
          options: [
            option({ id: 'go', label: 'Resign and go', summary: 'Six months that could change everything, or nothing.', possibilities: ['A new body of work', 'Coming home to no job'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.independence) * 40 - s.children * 25, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.passion = s.age; s.flags.priorLevel = s.level; setTrack(s, 'creative', 1); s.growth = clamp(s.growth + 12); ctx.emit({ kind: 'outcome', domain: 'growth', cause: c, tone: 'positive', weight: 0.55, title: 'Spends six months making work abroad', detail: 'They come back with a portfolio and no job.' }); } }),
            option({ id: 'stay', label: 'Stay in their job', summary: 'Security and a story about the one they turned down.', possibilities: ['Stability', 'Regret'], affinity: (s) => (100 - s.traits.risk) * 0.7 + s.children * 15, apply: (ctx) => { ctx.state.flags.regret ??= ctx.state.age; } }),
          ],
        },
      },
    ],
  },

  {
    id: 'high-stakes-bet',
    label: 'a high-stakes bet',
    category: 'career',
    domain: 'career',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [28, 62],
    attributes: ['risk', 'confidence'],
    photo: ['architecture-towers', 'work-suit', 'dark-peaks'],
    eligible: (s) => ['employee', 'founder', 'creative'].includes(s.track),
    weight: (s) => 0.008 + t(s.traits.risk) * 0.012 + s.level * 0.0015,
    scenarios: [
      {
        id: 'investors-want-scale',
        when: (s) => s.track === 'founder' && !!s.venture && s.venture.stage !== 'failed',
        text: (_s, _c, cast) => ({ title: 'Investors offer a large round', detail: `${cast.person('investor')} leads a group offering ${k$(cast.money(1000000, 4000000))} to expand aggressively, if they give up control of the board.` }),
        dilemma: {
          shape: 'control-or-growth',
          prompt: 'Do they take the round?',
          options: [
            option({ id: 'take', label: 'Take it and scale', summary: 'Growth at speed, someone else’s timetable.', possibilities: ['A company ten times larger', 'Being pushed out', 'Collapse'], affinity: (s) => t(s.traits.risk) * 80 + t(s.traits.ambition) * 40, apply: (ctx, r, c) => { const s = ctx.state; const win = r.chance(goodOdds(0.4 + ability(s) * 0.2, s.traits.luck)); if (s.venture) { s.venture.stage = win ? 'growing' : 'stalled'; s.venture.value *= win ? 3 : 0.5; } s.stress = clamp(s.stress + 12); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: win ? 'positive' : 'negative', weight: 0.75, title: win ? 'The company triples in size' : 'Growth stalls under the new board', detail: win ? 'New offices, new hires, new problems.' : 'The board wants answers they do not have.' }); } }),
            option({ id: 'refuse', label: 'Refuse and grow slowly', summary: 'Keep control and the pace they choose.', possibilities: ['Independence', 'Being overtaken'], affinity: (s) => t(s.traits.independence) * 70 + (100 - s.traits.risk) * 0.3, effects: { stats: { stress: -4, independence: 3 } } }),
          ],
        },
      },
      {
        id: 'turnaround',
        when: (s) => s.track === 'employee' && s.level >= 3,
        text: (_s, _c, cast) => ({ title: 'A struggling company asks them to lead a turnaround', detail: `${cast.fresh()}, who chairs a company in trouble, offers them the top job with real equity. Half the staff may not survive the year.` }),
        dilemma: {
          shape: 'leap-or-stay',
          prompt: 'Do they take the job?',
          options: [
            option({ id: 'lead', label: 'Lead the turnaround', summary: 'The hardest job of their life.', possibilities: ['A career-defining success', 'Public failure'], affinity: (s) => t(s.traits.confidence) * 70 + t(s.traits.ambition) * 50, apply: (ctx, r, c) => { const s = ctx.state; const o = r.weighted([{ value: 'win', weight: goodOdds(0.3 + ability(s) * 0.3, s.traits.luck) }, { value: 'mixed', weight: 0.35 }, { value: 'fail', weight: badOdds(0.25 + ctx.year.recession * 0.2, s.traits.luck) }]); if (o === 'win') { s.level = Math.min(10, s.level + 2); s.savings += Math.round(r.range(80000, 400000)); } if (o === 'fail') setTrack(s, 'between', s.level); s.title = titleFor(s); const ev = ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: o === 'win' ? 'positive' : o === 'fail' ? 'negative' : 'mixed', weight: 0.75, title: o === 'win' ? 'The turnaround works' : o === 'fail' ? 'The company fails under them' : 'The company survives, barely', detail: o === 'win' ? 'Their equity is suddenly worth something.' : o === 'fail' ? 'Administration, layoffs and their name in the papers.' : 'Two exhausting years and a company still standing.' }); if (o === 'fail') react(ctx, ev, 0.7); } }),
            option({ id: 'decline', label: 'Stay where they are', summary: 'Protect what they have built.', possibilities: ['Calmer years', 'Wondering'], affinity: (s) => (100 - s.traits.risk) * 0.8 + s.children * 15, apply: (ctx) => { ctx.state.flags.heldSteady = ctx.state.age; } }),
          ],
        },
      },
      {
        id: 'stake-savings',
        when: (s) => s.track === 'creative' || s.savings > 40000,
        text: (s) => ({ title: 'One ambitious project could change everything', detail: s.track === 'creative' ? 'A film, an album, a book: one project big enough to need all their savings.' : 'A property a friend is selling cheaply, in need of everything. It would take all their savings.' }),
        dilemma: {
          shape: 'all-in',
          prompt: 'Do they stake their savings on it?',
          options: [
            option({ id: 'all-in', label: 'Put everything in', summary: 'All their savings on one roll.', possibilities: ['A triumph', 'Losing most of it'], affinity: (s) => t(s.traits.risk) * 90, apply: (ctx, r, c) => { const s = ctx.state; const win = r.chance(goodOdds(0.35, s.traits.luck)); if (win) { s.savings = Math.round(s.savings * 2.2); if (s.track === 'creative') s.flags.breakthrough ??= s.age; } else s.savings = Math.round(s.savings * 0.35); ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: win ? 'positive' : 'negative', weight: 0.7, title: win ? 'The gamble pays off' : 'The gamble fails', detail: win ? 'Years later it reads like a turning point.' : 'Most of it is gone.' }); } }),
            option({ id: 'partial', label: 'Do a smaller version', summary: 'Risk a third, keep the rest.', possibilities: ['A modest success', 'A modest loss'], affinity: (s) => t(s.traits.thrift) * 50 + t(s.traits.risk) * 30, effects: { savingsPct: [-0.2, 0.25] } }),
            option({ id: 'pass', label: 'Pass', summary: 'Keep their savings intact.', possibilities: ['Security'], affinity: (s) => (100 - s.traits.risk) * 0.8, effects: { stats: { stress: -2 } }, followUps: [{ id: 'road-not-taken', factor: 1.4, years: 6 }] }),
          ],
        },
      },
    ],
  },
];

