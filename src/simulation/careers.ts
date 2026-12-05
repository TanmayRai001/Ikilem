import { ability, badOdds, goodOdds, type SimContext } from './context';
import { wealthOf } from './character';
import { clamp } from './math';
import type { LifeState, Track, VentureStage } from './types';

const CORPORATE = ['Intern', 'Junior associate', 'Associate', 'Senior associate', 'Manager', 'Senior manager', 'Director', 'Senior director', 'Vice president', 'Executive', 'Chief executive'];
const ENTRY = ['Trainee', 'Shop-floor worker', 'Crew member', 'Shift lead', 'Supervisor', 'Operations lead', 'Site manager'];
const CREATIVE = ['Aspiring creative', 'Emerging creative', 'Working creative', 'Established creative', 'Recognised creative', 'Acclaimed creative'];
const VENTURE: Record<VentureStage, string> = {
  early: 'Founder, early-stage venture',
  growing: 'Founder, growing company',
  stalled: 'Founder, stalled venture',
  mature: 'Founder, established company',
  sold: 'Founder, exited',
  failed: 'Founder, closed venture',
};

export function titleFor(s: LifeState): string {
  switch (s.track) {
    case 'school':
      return s.age < 5 ? 'Early childhood' : s.age < 12 ? 'At primary school' : 'At secondary school';
    case 'student':
      return 'University student';
    case 'entry':
      return ENTRY[Math.min(ENTRY.length - 1, s.level)];
    case 'employee':
      return CORPORATE[Math.min(CORPORATE.length - 1, s.level)];
    case 'founder':
      return s.venture ? VENTURE[s.venture.stage] : 'Founder';
    case 'creative':
      return CREATIVE[Math.min(CREATIVE.length - 1, s.level)];
    case 'between':
      return s.flags.exited ? 'Taking time after an exit' : 'Between jobs';
    case 'retired':
      return 'Retired';
  }
}

/**
 * base^n by repeated multiplication. Basic IEEE-754 arithmetic is identical in
 * every JavaScript engine; Math.pow is not guaranteed to be, and a one-ulp
 * difference could flip a threshold and break cross-browser replay.
 */
function powInt(base: number, n: number): number {
  let v = 1;
  for (let i = 0; i < Math.round(n); i++) v *= base;
  return v;
}

/** Annual take-home income for the current position. */
export function incomeFor(s: LifeState, noise: number): number {
  const place = (s.location === 'abroad' ? 1.12 : 1) * (s.flags.cityMove !== undefined ? 1.08 : 1);
  let base = 0;
  switch (s.track) {
    case 'school':
      base = 0;
      break;
    case 'student':
      base = 7000;
      break;
    case 'entry':
      base = 21000 * powInt(1.11, s.level);
      break;
    case 'employee':
      base = 29000 * powInt(1.165, s.level) * (s.education === 'degree' ? 1.12 : 1) * (s.flags.prestige !== undefined ? 1.1 : 1);
      break;
    case 'founder': {
      const stage = s.venture?.stage ?? 'early';
      base = { early: 9000, growing: 62000, stalled: 18000, mature: 105000 + s.level * 9000, sold: 0, failed: 0 }[stage];
      break;
    }
    case 'creative':
      base = (13000 + s.level * 8500) * (s.flags.breakthrough !== undefined ? 3.2 : 1);
      break;
    case 'between':
      base = 6000;
      break;
    case 'retired':
      base = 15000 + Math.max(0, s.savings) * 0.05; // pension + drawdown (drawdown leaves savings in finances)
      break;
  }
  return Math.max(0, Math.round(base * place * (1 + noise * 0.06)));
}

export function setTrack(s: LifeState, track: Track, level = s.level) {
  s.track = track;
  s.level = Math.max(0, level);
  s.yearsInRole = 0;
  s.title = titleFor(s);
}

/** One year of work life. */
export function advanceCareer(ctx: SimContext) {
  const { state: s, year } = ctx;
  const r = ctx.fortune.fork(`y${s.age}/career`);
  const luck = s.traits.luck;
  const skill = ability(s);
  s.yearsInRole++;

  switch (s.track) {
    case 'student': {
      const dropOut = badOdds(0.03 + (1 - s.traits.discipline / 100) * 0.07, luck);
      if (r.chance(dropOut)) {
        s.education = 'none';
        s.studyYearsLeft = 0;
        setTrack(s, 'entry', 1);
        s.flags.droppedOut = s.age;
        s.traits.confidence = clamp(s.traits.confidence - 6);
        ctx.emit({ kind: 'career', domain: 'growth', tone: 'negative', weight: 0.7, title: 'Leaves university without a degree', detail: 'The course stops making sense. They take a job instead, carrying the debt but not the qualification.' });
        break;
      }
      s.studyYearsLeft--;
      const debtByWealth = s.flags.scholarship !== undefined ? 0 : { precarious: 13000, modest: 9500, comfortable: 4000, affluent: 0 }[wealthOf(s)];
      s.debt += debtByWealth;
      s.growth = clamp(s.growth + 4);
      if (s.studyYearsLeft <= 0) {
        s.education = 'degree';
        const distinction = r.chance(goodOdds(0.12 + (s.traits.intelligence / 100) * 0.25 + (s.traits.discipline / 100) * 0.15, luck));
        if (distinction) s.flags.distinction = s.age;
        const hired = r.chance(goodOdds(0.55 + skill * 0.3 - year.recession * 0.3, luck));
        setTrack(s, hired ? 'employee' : 'between', distinction ? 2 : 1);
        ctx.emit({
          kind: 'milestone',
          domain: 'growth',
          tone: 'positive',
          weight: 0.65,
          title: distinction ? 'Graduates with distinction' : 'Graduates',
          detail: hired
            ? `Walks straight into a first role as ${s.title.toLowerCase()}.`
            : year.recession > 0
              ? 'Graduates into a weak job market and starts searching.'
              : 'Starts the search for a first proper job.',
        });
      }
      break;
    }

    case 'entry':
    case 'employee': {
      const corporate = s.track === 'employee';
      const ceiling = corporate ? 10 : ENTRY.length - 1;
      const mentor = s.flags.mentor !== undefined && s.age - s.flags.mentor < 4 ? 0.1 : 0;
      const plateau = s.yearsInRole > 4 ? 0.04 : 0;
      const promo = goodOdds(0.07 + skill * 0.16 + mentor + year.boom * 0.06 - plateau - s.level * 0.008 + (s.traits.ambition - 50) * 0.0015 - (s.flags.record !== undefined && s.age - s.flags.record < 10 ? 0.04 : 0), luck);
      const layoff = badOdds(0.018 + year.recession * 0.11 + year.disruption * 0.12, luck);
      const burnout = s.stress > 72 ? badOdds(0.12 + (s.stress - 72) * 0.01, luck) : 0;

      if (r.chance(layoff)) {
        setTrack(s, 'between', s.level);
        s.traits.confidence = clamp(s.traits.confidence - 5);
        s.stress = clamp(s.stress + 14);
        ctx.emit({ kind: 'career', domain: 'career', tone: 'negative', weight: 0.75, title: 'Laid off', detail: year.recession > 0 ? 'The downturn reaches their team. The role disappears with a month of notice.' : 'A restructuring removes their role.', factors: year.recession > 0 || year.disruption > 0 ? [] : [{ kind: 'circumstance', label: 'A company restructuring outside their control' }] });
      } else if (r.chance(burnout)) {
        s.flags.burnout = s.age;
        s.health = clamp(s.health - 10);
        s.satisfaction = clamp(s.satisfaction - 20);
        const quits = r.chance(0.45);
        if (quits) setTrack(s, 'between', s.level);
        ctx.emit({ kind: 'career', domain: 'health', tone: 'negative', weight: 0.7, title: 'Burns out', factors: [{ kind: 'circumstance', label: 'Months of stress above sustainable levels' }, ...(s.flags.workaholic !== undefined ? [{ kind: 'disposition' as const, label: 'A disciplined streak that tipped into overwork' }] : [])], detail: quits ? 'Months of overload end with them walking away from the job.' : 'They keep going, but something has gone out of the work.' });
      } else if (s.level < ceiling && r.chance(promo)) {
        s.level++;
        s.yearsInRole = 0;
        s.title = titleFor(s);
        s.satisfaction = clamp(s.satisfaction + 8);
        s.traits.confidence = clamp(s.traits.confidence + 2);
        ctx.emit({
          kind: 'career', domain: 'career', tone: 'positive', weight: 0.3 + s.level * 0.04, title: `Promoted to ${s.title.toLowerCase()}`, detail: 'Recognition for steady, visible work.',
          factors: [
            { kind: 'disposition', label: skill > 0.6 ? 'Strong ability and discipline' : skill < 0.45 ? 'Promoted despite modest ability scores' : 'Solid, steady performance' },
            ...(mentor ? [{ kind: 'history' as const, label: 'A mentor’s backing' }] : []),
          ],
        });
      } else if (s.yearsInRole === 6) {
        ctx.emit({ kind: 'career', domain: 'career', tone: 'mixed', weight: 0.35, title: 'Plateaus', detail: 'Six years in the same role. Comfortable, but the trajectory has flattened.' });
      }
      // Routine wears on restless people.
      // Routine wears on restless people; a low rung wears on the ambitious.
      s.satisfaction = clamp(s.satisfaction - (s.traits.curiosity - 45) * 0.06 * Math.min(1, s.yearsInRole / 3) - Math.max(0, s.traits.ambition - 55) * 0.04 * Math.max(0, 4 - s.level) / 4 + r.normal() * 3);
      // Self-taught degree later in life.
      if (!corporate && s.education === 'none' && s.age < 40 && r.chance(0.025 + (s.traits.curiosity / 100) * 0.03)) {
        s.education = 'degree';
        s.debt += 18000;
        setTrack(s, 'employee', 1);
        ctx.emit({ kind: 'milestone', domain: 'growth', tone: 'positive', weight: 0.55, title: 'Earns a degree part-time', detail: 'Years of evenings pay off; it opens doors that were closed before.' });
      }
      break;
    }

    case 'founder':
      advanceVenture(ctx, r);
      break;

    case 'creative': {
      if (s.level < CREATIVE.length - 1 && r.chance(0.16 + (s.traits.discipline / 100) * 0.16 + (s.traits.intelligence / 100) * 0.05)) {
        s.level++;
        s.title = titleFor(s);
        ctx.emit({ kind: 'career', domain: 'career', tone: 'positive', weight: 0.3, title: `Becomes ${s.title.toLowerCase()}`, detail: 'The work finds a slightly larger audience.' });
      }
      if (s.flags.breakthrough === undefined && r.chance(goodOdds(0.02 + s.level * 0.014, luck))) {
        s.flags.breakthrough = s.age;
        s.level = Math.min(CREATIVE.length - 1, s.level + 2);
        s.title = titleFor(s);
        s.traits.confidence = clamp(s.traits.confidence + 10);
        ctx.emit({ kind: 'career', domain: 'career', tone: 'positive', weight: 0.9, title: 'A breakthrough', factors: [{ kind: 'history', label: 'Years of slowly building an audience' }], detail: 'One piece of work catches far beyond their circle. Income and opportunities multiply.' });
      } else if (s.debt > 18000 && s.savings < 2000 && r.chance(0.32 - (s.traits.risk / 100) * 0.15)) {
        setTrack(s, s.education === 'degree' ? 'employee' : 'entry', Math.max(1, (s.flags.priorLevel ?? 2) - 1));
        s.flags.returnedToWork = s.age;
        ctx.emit({ kind: 'career', domain: 'career', tone: 'mixed', weight: 0.7, title: 'Returns to steady work', factors: [{ kind: 'circumstance', label: `Debt of about $${Math.round(s.debt / 1000)}k with almost no savings` }], detail: 'Debt finally outweighs hope. They take a conventional job, a step below where they left.' });
      }
      s.satisfaction = clamp(s.satisfaction + 1 + r.normal() * 3);
      break;
    }

    case 'between': {
      const record = s.flags.record !== undefined && s.age - s.flags.record < 10 ? 0.22 : 0;
      const find = goodOdds(0.42 + skill * 0.35 - year.recession * 0.25 - year.disruption * 0.2 - year.technology * 0.08 + (s.flags.exited !== undefined ? 0.2 : 0) - record + (ctx.coherent ? year.employment * 0.12 : 0), luck);
      if (s.flags.exited !== undefined && s.traits.risk > 55 && r.chance(0.35)) {
        setTrack(s, 'founder', 3);
        s.venture = { stage: 'early', years: 0, value: 120000 };
        s.title = titleFor(s);
        ctx.emit({ kind: 'career', domain: 'career', tone: 'neutral', weight: 0.6, title: 'Starts another company', detail: 'With capital and scar tissue, they try again.' });
      } else if (r.chance(find)) {
        const corporate = s.education === 'degree' || s.level >= 3 || s.flags.exited !== undefined;
        const level = s.flags.exited !== undefined ? 6 : Math.max(corporate ? 1 : 0, s.level - (r.chance(0.5) ? 1 : 0));
        setTrack(s, corporate ? 'employee' : 'entry', level);
        s.satisfaction = 55;
        ctx.emit({ kind: 'career', domain: 'career', tone: 'positive', weight: 0.4, title: `Hired as ${s.title.toLowerCase()}`, detail: 'Back in work.' });
      }
      break;
    }
    default:
      break;
  }

  // Retirement.
  if (s.track !== 'retired' && s.age >= 60) {
    // Retirement is possible, not compulsory: it depends on means, drive and the work itself.
    const netAssets = s.savings + (s.home ? s.home.value - s.home.mortgage : 0) - s.debt;
    const p =
      (netAssets > 450000 ? 0.15 : 0.03) + Math.min(0.16, Math.max(0, s.age - 64) * 0.02) - (s.traits.ambition - 50) * 0.004 -
      (s.track === 'creative' || s.track === 'founder' ? 0.12 : 0) - (s.satisfaction > 65 ? 0.07 : 0) + (s.health < 50 ? 0.15 : 0);
    if (r.chance(Math.max(0.01, p))) {
      s.flags.careerPeak = s.flags.careerPeak ?? s.level;
      setTrack(s, 'retired', s.level);
      ctx.emit({ kind: 'milestone', domain: 'career', tone: 'neutral', weight: 0.55, title: 'Retires', detail: netAssets > 450000 ? 'With enough put aside, they stop working on their own terms.' : 'Age makes the decision for them.' });
    }
  }
  s.title = titleFor(s);
}

function advanceVenture(ctx: SimContext, r: ReturnType<SimContext['fortune']['fork']>) {
  const { state: s, year } = ctx;
  const v = s.venture;
  if (!v) return;
  const luck = s.traits.luck;
  const skill = ability(s) * 0.8 + (s.traits.confidence / 100) * 0.2;
  v.years++;

  type Next = VentureStage | 'same';
  const options: { value: Next; weight: number }[] = [];
  switch (v.stage) {
    case 'early':
      options.push(
        { value: 'growing', weight: goodOdds(0.18 + skill * 0.28 + year.boom * 0.15, luck) },
        { value: 'stalled', weight: 0.22 + year.recession * 0.1 },
        { value: 'failed', weight: badOdds(0.1 + year.recession * 0.18 + (1 - skill) * 0.12 + (v.years > 3 ? 0.08 : 0), luck) },
        { value: 'same', weight: v.years < 3 ? 0.4 : 0.06 },
      );
      break;
    case 'growing':
      options.push(
        { value: 'mature', weight: 0.13 + skill * 0.15 },
        { value: 'sold', weight: goodOdds(0.045 + skill * 0.05 + year.boom * 0.05, luck) },
        { value: 'stalled', weight: badOdds(0.14 + year.recession * 0.2, luck) },
        { value: 'failed', weight: badOdds(0.04 + year.recession * 0.1 + year.disruption * 0.1, luck) },
        { value: 'same', weight: 0.5 },
      );
      break;
    case 'stalled':
      options.push(
        { value: 'growing', weight: goodOdds(0.14 + skill * 0.2, luck) },
        { value: 'failed', weight: badOdds(0.22 + year.recession * 0.15, luck) },
        { value: 'sold', weight: goodOdds(0.04, luck) },
        { value: 'same', weight: 0.45 },
      );
      break;
    case 'mature':
      options.push(
        { value: 'sold', weight: goodOdds(0.06, luck) },
        { value: 'stalled', weight: badOdds(0.05 + year.recession * 0.14, luck) },
        { value: 'same', weight: 0.85 },
      );
      break;
    default:
      return;
  }

  const next = r.weighted(options);
  const growthFactor = { early: r.range(0.9, 1.4), growing: r.range(1.3, 2.1), stalled: r.range(0.75, 1), mature: r.range(1.03, 1.18), sold: 1, failed: 0 }[v.stage];
  v.value = Math.round(v.value * growthFactor * (1 - year.recession * 0.2));
  if (next === 'same') {
    s.title = titleFor(s);
    return;
  }
  const prev = v.stage;
  v.stage = next;
  switch (next) {
    case 'growing':
      s.level = Math.min(10, s.level + 1);
      v.value = Math.round(v.value * 1.8 + 150000);
      s.traits.confidence = clamp(s.traits.confidence + 5);
      ctx.emit({ kind: 'career', domain: 'career', tone: 'positive', weight: 0.7, title: prev === 'stalled' ? 'The company finds a second wind' : 'The company starts to grow', detail: prev === 'stalled' ? 'A pivot lands. Customers return and the team grows again.' : 'Revenue becomes real; they hire their first employees.' });
      break;
    case 'stalled':
      s.stress = clamp(s.stress + 10);
      ctx.emit({ kind: 'career', domain: 'career', tone: 'negative', weight: 0.5, title: 'The company stalls', factors: [{ kind: 'circumstance', label: `Venture value fell to about $${Math.round(v.value / 1000)}k` }], detail: year.recession > 0 ? 'The downturn freezes customers’ budgets. Growth stops.' : 'Growth stops. Every month is a negotiation with runway.' });
      break;
    case 'mature':
      s.level = Math.min(10, s.level + 2);
      ctx.emit({ kind: 'career', domain: 'career', tone: 'positive', weight: 0.75, title: 'The company becomes established', detail: 'Profitable, respected and no longer fragile.' });
      break;
    case 'sold': {
      const proceeds = Math.round(v.value * r.range(0.45, 0.7));
      s.savings += proceeds;
      s.flags.exited = s.age;
      s.flags.careerPeak = s.level + 2;
      setTrack(s, 'between', s.level + 1);
      ctx.emit({ kind: 'career', domain: 'money', tone: 'positive', weight: 0.95, title: 'Sells the company', factors: [{ kind: 'history', label: `${v.years} years of building it` }], detail: `An acquisition turns years of risk into roughly ${formatK(proceeds)} for them personally.` });
      break;
    }
    case 'failed': {
      const guarantee = Math.round(12000 + (s.traits.risk / 100) * 60000 * r.range(0.4, 1));
      s.debt += guarantee;
      s.flags.ventureFailed = s.age;
      s.traits.confidence = clamp(s.traits.confidence - 9);
      s.stress = clamp(s.stress + 18);
      setTrack(s, 'between', Math.max(1, s.level - 1));
      s.venture = null;
      ctx.emit({
        kind: 'career', domain: 'career', tone: 'negative', weight: 0.9, title: 'The company fails',
        factors: [
          ...(prev === 'stalled' ? [{ kind: 'history' as const, label: 'The company had already stalled' }] : []),
          ...(s.savings < 10000 ? [{ kind: 'circumstance' as const, label: 'Limited financial reserves to extend the runway' }] : []),
          ...(s.traits.risk > 60 ? [{ kind: 'disposition' as const, label: 'High risk tolerance: personal guarantees on company debt' }] : []),
          ...(skill < 0.5 ? [{ kind: 'disposition' as const, label: 'Execution skills below what the market demanded' }] : []),
        ], detail: `They wind it down and walk away with about ${formatK(guarantee)} of personal debt.` });
      break;
    }
  }
  s.title = titleFor(s);
}

const formatK = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1000)}k`);
