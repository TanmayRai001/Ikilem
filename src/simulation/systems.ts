import { badOdds, type SimContext } from './context';
import { supportOf, settingOf } from './character';
import { clamp } from './math';
import { incomeFor } from './careers';
import { extraExpenses, tickModifiers } from './events/effects';

/** Dating, partnership, marriage, separation and children. */
export function advanceRelationships(ctx: SimContext) {
  const { state: s } = ctx;
  const r = ctx.fortune.fork(`y${s.age}/love`);
  const t = s.traits;
  const rel = s.relationship;
  const luck = t.luck;
  rel.years++;

  const drift = (t.social - 50) * 0.03 + (t.empathy - 50) * 0.04 + (t.steadiness - 50) * 0.04 - (t.impulsiveness - 50) * 0.02 - (s.stress - 45) * 0.07 + r.normal() * 5 - (s.flags.workaholic !== undefined ? 2 : 0);

  switch (rel.status) {
    case 'single':
      // New relationships come from the life-event library ('fall-in-love').
      break;
    case 'dating':
      rel.quality = clamp(rel.quality + drift);
      if (rel.years >= 1 && rel.quality > 55 && r.chance(0.4)) {
        rel.status = 'partnered';
        rel.years = 0;
        ctx.emit({ kind: 'milestone', domain: 'relationships', tone: 'positive', weight: 0.45, title: 'Moves in with their partner', detail: 'The relationship becomes a shared life.' });
      } else if (rel.quality < 48 && r.chance(0.35)) {
        s.relationship = { status: 'single', quality: 0, years: 0 };
        s.stress = clamp(s.stress + 5);
        ctx.emit({ kind: 'chance', domain: 'relationships', tone: 'negative', weight: 0.25, title: 'A relationship ends', detail: 'It fades rather than breaks.' });
      }
      break;
    case 'partnered':
    case 'married': {
      rel.quality = clamp(rel.quality + drift + (rel.status === 'married' ? 0.5 : 0));
      const split = rel.quality < 32 ? badOdds(rel.status === 'married' ? 0.2 : 0.32, luck) : 0;
      if (r.chance(split)) {
        const married = rel.status === 'married';
        if (married) {
          s.savings = Math.round(s.savings * 0.55);
          if (s.home) s.home = { value: s.home.value * 0.5, mortgage: s.home.mortgage * 0.5 };
        }
        s.relationship = { status: 'separated', quality: 0, years: 0 };
        s.stress = clamp(s.stress + (married ? 24 : 14));
        s.flags.divorced = married ? s.age : s.flags.divorced ?? -1;
        ctx.emit({
          kind: 'chance', domain: 'relationships', tone: 'negative', weight: married ? 0.85 : 0.55, title: married ? 'Divorce' : 'Separates from their partner',
          factors: [
            { kind: 'history', label: 'Relationship quality had been declining for some time' },
            ...(s.stress > 60 ? [{ kind: 'circumstance' as const, label: 'Chronic stress at home and work' }] : []),
            ...(s.flags.workaholic !== undefined ? [{ kind: 'disposition' as const, label: 'Work had been crowding out the relationship' }] : []),
            ...(married ? [{ kind: 'circumstance' as const, label: 'Shared assets were divided' }] : []),
          ], detail: married ? 'The marriage ends. Assets, routines and friendships are divided.' : 'Years together end in a difficult separation.' });
        break;
      }
      // Many couples marry without a dramatic proposal scene; some lives are asked about it instead (see 'marriage-proposal').
      if (rel.status === 'partnered' && rel.years >= 3 && rel.quality > 62 && s.age >= 22 && r.chance(0.05 + (s.value === 'connection' ? 0.03 : 0))) {
        rel.status = 'married';
        s.flags.married = s.age;
        ctx.emit({ kind: 'milestone', domain: 'relationships', tone: 'positive', weight: 0.6, title: 'Marries', detail: 'No grand proposal: one day it simply makes sense, and they book the registry office.' });
      }
      const wantsKids = { security: 0.04, achievement: -0.05, connection: 0.08, freedom: -0.07 }[s.value] + (t.attachment - 50) * 0.001;
      if (rel.status === 'married' && s.age >= 25 && s.age <= 43 && s.children < 3) {
        const p = 0.16 + wantsKids - (s.stress > 70 ? 0.08 : 0) - s.children * 0.05;
        if (r.chance(p)) {
          s.children++;
          s.flags.firstChild ??= s.age;
          s.flags.lastChild = s.age;
          s.stress = clamp(s.stress + 8);
          s.family = clamp(s.family + 6);
          ctx.emit({ kind: 'milestone', domain: 'family', tone: 'positive', weight: 0.7, title: s.children === 1 ? 'Becomes a parent' : 'Another child', factors: s.flags.married !== undefined ? [{ kind: 'history', label: `Married at ${s.flags.married}` }] : [], detail: s.children === 1 ? 'Everything reorganises around someone new.' : 'The household grows, along with the costs and the noise.' });
        }
      }
      break;
    }
    case 'separated':
      if (rel.years >= 2 || r.chance(0.4)) s.relationship = { status: 'single', quality: 0, years: 0 };
      break;
  }
}

/** Health, stress, social network, family closeness and personal growth. */
export function advanceWellbeing(ctx: SimContext) {
  const { state: s, year } = ctx;
  const r = ctx.fortune.fork(`y${s.age}/body`);
  const t = s.traits;
  tickModifiers(s);

  // Health
  const cap = Math.min(s.flags.chronic !== undefined ? 72 : 96, s.flags.disability !== undefined ? 70 : 96);
  let dh = (t.discipline - 50) * 0.025 + r.normal() * 1.4;
  if (s.age > 38) dh -= 0.35;
  if (s.age > 55) dh -= 0.7;
  if (s.age > 68) dh -= 0.9;
  if (s.stress > 60) dh -= (s.stress - 60) * 0.07;
  if (s.health < cap - 10) dh += 1.2;
  s.health = clamp(Math.min(cap, s.health + dh));

  // Stress
  const work = {
    school: 30, student: 36, entry: 40, employee: 34 + s.level * 3, founder: s.venture?.stage === 'mature' ? 52 : 68,
    creative: 40, between: 56, retired: 16,
  }[s.track];
  const money = (s.debt > Math.max(15000, s.income) ? 14 : 0) + (s.savings < 1000 && s.age > 22 ? 8 : 0);
  const support =
    (s.relationship.status === 'married' || s.relationship.status === 'partnered' ? s.relationship.quality * 0.1 : 0) + s.social * 0.08 + s.family * 0.04;
  const kids = s.children * 4;
  const world = year.recession * 6 + year.disruption * 8;
  const employedNow = s.track === 'employee' || s.track === 'entry';
  if (!employedNow) s.workConflict = 0;
  const burdens = s.caregiving * 0.15 + s.workConflict * 0.12 + (s.substance === 'struggling' ? 8 : 0);
  const target = clamp(work + money + kids + world + burdens - support - (t.steadiness - 50) * 0.35 + 10);
  s.stress = clamp(s.stress + (target - s.stress) * 0.4 + r.normal() * 2);

  // Social network
  const socialTarget = t.social * 0.7 + 18 - (s.location === 'abroad' && s.flags.abroad !== undefined && s.age - s.flags.abroad < 3 ? 15 : 0) - s.children * 2;
  s.social = clamp(s.social + (socialTarget - s.social) * 0.2 + r.normal() * 2);

  // Family closeness
  const famTarget = (s.location === 'abroad' ? 38 : 62) + s.children * 6 + (supportOf(ctx.profile) === 'close' ? 12 : supportOf(ctx.profile) === 'distant' ? -15 : 0);
  s.family = clamp(s.family + (famTarget - s.family) * 0.12 + r.normal() * 1.5);

  // Personal growth
  let dg = 0.4 + (t.curiosity - 50) * 0.02 + r.normal() * 0.8;
  if (s.track === 'founder') dg += 2.2;
  if (s.track === 'creative') dg += 1.8;
  if (s.track === 'between') dg += 0.3;
  if (s.location === 'abroad' && s.flags.abroad !== undefined && s.age - s.flags.abroad < 4) dg += 2.5;
  if ((s.track === 'employee' || s.track === 'entry') && s.yearsInRole > 4) dg -= 0.6;
  if (s.track === 'employee' && s.yearsInRole <= 2) dg += 1;
  // Diminishing returns: growth gets harder the further along they are.
  s.growth = clamp(s.growth + (dg > 0 ? dg * (1 - s.growth / 115) : dg));

  // Emotional wellbeing drifts towards a baseline set by disposition and circumstances.
  const together = s.relationship.status === 'married' || s.relationship.status === 'partnered';
  const lonely = s.social < 38 && !together;
  const moodTarget =
    56 + (t.steadiness - 50) * 0.3 + (together ? s.relationship.quality * 0.08 : 0) + s.social * 0.08 + s.interests * 1.5 -
    s.stress * 0.22 - (lonely ? 9 : 0) - (s.substance === 'struggling' ? 10 : 0) - (s.track === 'between' && s.flags.exited === undefined ? 6 : 0) +
    (s.flags.support !== undefined && s.age - s.flags.support < 3 ? 4 : 0);
  s.mood = clamp(s.mood + (moodTarget - s.mood) * 0.35 + r.normal() * 2.5);

  // Motivation follows how meaningful the work and days feel.
  const motTarget = 38 + s.satisfaction * 0.28 + (t.curiosity - 50) * 0.1 + s.interests * 2 + s.growth * 0.08 - (s.yearsInRole > 6 ? 6 : 0) - (s.track === 'between' ? 8 : 0);
  s.motivation = clamp(s.motivation + (motTarget - s.motivation) * 0.3 + r.normal() * 2);

  // Unhealthy coping builds under strain and fades when life eases or support helps.
  const strained = s.stress > 65 || s.mood < 35;
  const supported = s.flags.support !== undefined && s.age - s.flags.support < 4;
  s.coping = clamp(s.coping + (strained ? 3 + (50 - t.steadiness) * 0.04 : -5) - (supported ? 5 : 0));

  // Substance use is a health condition: it costs health while active and recovery restores it.
  if (s.substance === 'struggling') s.health = clamp(s.health - 1.5);
  if (s.substance === 'recovering') s.health = clamp(s.health + 0.8);

  // Responsibilities and friction ease over time.
  s.caregiving = clamp(s.caregiving - 6);
  s.workConflict = clamp(s.workConflict - 10);

  // Personality evolves slowly through age and experience.
  if (s.age > 22) t.impulsiveness = clamp(t.impulsiveness - 0.35);
  if (s.age > 28) t.approval = clamp(t.approval - 0.2);
  if (s.age > 42) t.risk = clamp(t.risk - 0.15);
  if (s.age > 50) t.ambition = clamp(t.ambition - 0.25);
  t.attachment = clamp(t.attachment + (s.family - t.attachment) * 0.02);
  if (s.caregiving > 30 || (s.children > 0 && s.age - (s.flags.lastChild ?? 0) < 12)) t.empathy = clamp(t.empathy + 0.25);
  // Family expectations loosen with age and once a life is clearly their own.
  s.expectation = clamp(s.expectation - (s.age > 30 ? 1.5 : 0.4) - (s.flags.ownPath !== undefined ? 3 : 0));

  // Character slowly settles with age
  if (s.age > 30) t.steadiness = clamp(t.steadiness + 0.15);
  if (s.flags.workaholic === undefined && t.discipline > 70 && s.stress > 65 && s.track !== 'retired') s.flags.workaholic = s.age;
}

/** Income, spending, investment returns, debt and housing. */
export function advanceFinances(ctx: SimContext) {
  const { state: s, year, profile } = ctx;
  const r = ctx.fortune.fork(`y${s.age}/money`);
  const t = s.traits;

  s.income = incomeFor(s, r.normal());
  if (s.track === 'retired') s.savings -= Math.round(Math.max(0, s.savings) * 0.05);
  const city = settingOf(profile) === 'city' || s.location === 'abroad';
  const household = s.relationship.status === 'married' || s.relationship.status === 'partnered' ? 0.86 : 1;
  // Living costs adapt (cheaper housing, fewer extras) when income is low.
  const core = s.income >= 30000 ? 19000 : 9500 + s.income * 0.32;
  const base = (s.track === 'school' ? 0 : s.track === 'student' ? 12000 : core) + (city ? 4500 : 0) + (s.location === 'abroad' ? 3500 : 0) - (s.home ? 6000 : 0);
  // Lifestyle creep: most extra income gets spent; discipline keeps more of it.
  // Financial discipline sets how much extra income gets spent; impulsiveness adds to it.
  const creep = Math.max(0.46, 0.79 - (t.thrift - 50) * 0.005 + Math.max(0, t.impulsiveness - 60) * 0.002);
  const lifestyle = Math.max(0, s.income - 20000) * creep;
  const mortgage = s.home ? Math.min(s.home.mortgage, s.home.value * 0.045) : 0;
  // In serious debt people cut back hard: no extras, cheaper everything.
  const austerity = s.debt > Math.max(20000, s.income * 1.5) ? 0.82 : 1;
  const expenses = ((base + (austerity < 1 ? 0 : lifestyle)) * household + s.children * 8500 * austerity + (s.home ? s.home.value * 0.012 : 0) + extraExpenses(s) * austerity) * austerity;

  let net = s.income - expenses;
  // Investment returns: risk tolerance sets exposure.
  if (s.savings > 0) {
    const exposure = 0.25 + (t.risk / 100) * 0.6;
    net += s.savings * (0.01 + (year.marketReturn - 0.01) * exposure);
  }
  // Debt interest and repayment.
  // Debt interest. Very large arrears go into arrangements or default, where interest is frozen or small.
  const unmanageable = s.debt > Math.max(40000, s.income * 3);
  s.debt = Math.round(s.debt * (unmanageable ? 1.015 : 1.065));
  // Minimum repayments come out of income every year.
  if (s.debt > 0 && s.income > 0) {
    const minimum = Math.min(s.debt, s.income * (unmanageable ? 0.08 : 0.05));
    s.debt -= Math.round(minimum);
    s.savings -= Math.round(minimum);
  }
  s.savings = Math.round(s.savings + net);
  if (mortgage > 0 && s.home) {
    s.home.mortgage = Math.max(0, s.home.mortgage - mortgage);
    s.savings -= Math.round(mortgage * 0.6); // remainder is in the base budget
  }
  if (s.savings < 0) {
    s.debt += -s.savings;
    s.savings = 0;
  } else if (s.debt > 0) {
    const pay = Math.min(s.debt, s.savings * 0.5);
    s.debt -= pay;
    s.savings -= pay;
  }
  s.debt = Math.round(s.debt);
  s.savings = Math.round(s.savings);

  // Housing market
  if (s.home) s.home.value = Math.round(s.home.value * (1 + 0.008 + year.housing * 0.04 - year.recession * 0.05)); // real terms

  // Buying a home
  const creditBarred = s.flags.bankrupt !== undefined && s.age - s.flags.bankrupt < 7;
  if (!s.home && !creditBarred && s.age >= 26 && s.track !== 'student' && s.relationship.status !== 'separated') {
    const price = Math.round(230000 * (settingOf(profile) === 'city' ? 1.55 : settingOf(profile) === 'rural' ? 0.7 : 1) * (s.location === 'abroad' ? 1.2 : 1) * (1 + year.housing * 0.15));
    const settled = s.location === 'home' || (s.flags.abroad !== undefined && s.age - s.flags.abroad > 3);
    const inclination = { security: 0.22, connection: 0.18, achievement: 0.12, freedom: 0.06 }[s.value] * (0.6 + t.thrift / 125);
    if (settled && s.savings > price * 0.18 && s.income > price * 0.14 && r.chance(inclination)) {
      s.savings -= Math.round(price * 0.18);
      s.home = { value: price, mortgage: Math.round(price * 0.82) };
      ctx.emit({ kind: 'milestone', domain: 'money', tone: 'positive', weight: 0.5, title: 'Buys a home', factors: [{ kind: 'circumstance', label: `Savings covered a deposit of about $${Math.round((price * 0.18) / 1000)}k` }], detail: 'A deposit, a mortgage and a place that is theirs.' });
    }
  }
}
