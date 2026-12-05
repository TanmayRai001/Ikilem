import { Rng } from './rng';
import type { WorldEvent } from './types';

/** Macro conditions for one year. Shared by both lives. */
export interface WorldYear {
  age: number;
  recession: number; // 0..1 severity
  boom: number; // 0..1
  disruption: number; // 0..1
  housing: number; // -1..1 housing market direction
  marketReturn: number; // annual return on savings/investments
  political: number; // 0..1 political instability
  technology: number; // 0..1 technological disruption of work
  environment: number; // 0..1 environmental disruption (floods, fires, storms)
  /** -1..1 how easy it is to find work this year (derived from the cycle plus local noise). */
  employment: number;
  /** A technology or social development that defines this year, if any. */
  trend?: string;
  /** A change in their region (depends on where they grew up), if any. */
  regional?: { id: string; title: string; tone: 'positive' | 'negative' };
}

export interface World {
  years: Map<number, WorldYear>;
  events: WorldEvent[];
  at(age: number): WorldYear;
}

const CALM = (age: number): WorldYear => ({ age, recession: 0, boom: 0, disruption: 0, housing: 0, marketReturn: 0.04, political: 0, technology: 0, environment: 0, employment: 0 });

/**
 * Generates the macro-economic backdrop for the whole lifespan from the seed.
 * The world is identical for Life A and Life B: only their exposure differs.
 */
export function generateWorld(seed: string, startAge: number, endAge: number, setting: string = 'town'): World {
  const rng = new Rng(`world/${seed}`);
  const years = new Map<number, WorldYear>();
  const events: WorldEvent[] = [];
  let recessionLeft = 0;
  let recessionSeverity = 0;
  let boomLeft = 0;
  let disruptionLeft = 0;
  let housingTrend = rng.range(-0.3, 0.5);
  let politicalLeft = 0;
  let techLeft = 0;

  for (let age = startAge; age <= endAge; age++) {
    const y = CALM(age);
    const r = rng.fork(age);

    if (recessionLeft <= 0 && boomLeft <= 0 && r.chance(0.075)) {
      recessionLeft = r.int(1, 3);
      recessionSeverity = r.range(0.35, 1);
      events.push({
        age,
        id: `world-recession-${age}`,
        type: 'recession',
        intensity: recessionSeverity,
        title: recessionSeverity > 0.7 ? 'A deep recession' : 'An economic downturn',
        detail:
          recessionSeverity > 0.7
            ? 'Credit dries up, firms cut staff and asset prices fall sharply.'
            : 'Hiring slows and markets wobble for a while.',
      });
    } else if (recessionLeft <= 0 && boomLeft <= 0 && r.chance(0.09)) {
      boomLeft = r.int(2, 4);
      events.push({
        age,
        id: `world-boom-${age}`,
        type: 'boom',
        intensity: 0.6,
        title: 'A boom cycle',
        detail: 'Money is cheap, companies hire aggressively and new ventures get funded.',
      });
    }

    if (disruptionLeft <= 0 && r.chance(0.022)) {
      disruptionLeft = r.int(1, 2);
      events.push({
        age,
        id: `world-disruption-${age}`,
        type: 'disruption',
        intensity: 0.8,
        title: 'A global disruption',
        detail: 'A sudden crisis shutters whole industries and keeps people apart.',
      });
    }

    if (politicalLeft <= 0 && r.chance(0.035)) {
      politicalLeft = r.int(2, 4);
      events.push({ age, id: `world-political-${age}`, type: 'political', intensity: 0.7, title: 'Political instability', detail: 'Elections, protests and sudden policy swings make the future feel less certain.' });
    }
    if (techLeft <= 0 && r.chance(0.05)) {
      techLeft = r.int(3, 5);
      events.push({ age, id: `world-technology-${age}`, type: 'technology', intensity: 0.7, title: 'A wave of automation', detail: 'New technology reshapes whole professions within a few years.' });
    }
    if (r.chance(0.04)) {
      y.environment = r.range(0.5, 1);
      events.push({ age, id: `world-environment-${age}`, type: 'environment', intensity: y.environment, title: 'An environmental disaster', detail: 'Floods, fires or storms hit the region hard.' });
    }

    if (r.chance(0.08)) {
      housingTrend = r.range(-0.6, 0.8);
      if (Math.abs(housingTrend) > 0.45) {
        events.push({
          age,
          id: `world-housing-${age}`,
          type: 'housing',
          intensity: Math.abs(housingTrend),
          title: housingTrend > 0 ? 'Housing prices surge' : 'Housing prices slump',
          detail: housingTrend > 0 ? 'Owning becomes harder to reach and more valuable to hold.' : 'Property values slide for several years.',
        });
      }
    }

    if (recessionLeft > 0) {
      y.recession = recessionSeverity;
      recessionLeft--;
    }
    if (boomLeft > 0) {
      y.boom = 0.6;
      boomLeft--;
    }
    if (disruptionLeft > 0) {
      y.disruption = 0.8;
      disruptionLeft--;
    }
    if (politicalLeft > 0) {
      y.political = 0.7;
      politicalLeft--;
    }
    if (techLeft > 0) {
      y.technology = 0.7;
      techLeft--;
    }
    y.housing = housingTrend;
    y.marketReturn = 0.028 + y.boom * 0.06 - y.recession * 0.2 - y.disruption * 0.08 + r.normal() * 0.05;
    years.set(age, y);
  }

  extendWorld(seed, startAge, endAge, setting, years, events);
  return { years, events, at: (age) => years.get(age) ?? CALM(age) };
}

const TECHNOLOGY = [
  ['Everyone carries the internet in their pocket', 'Phones become the centre of daily life; work and friendship follow.'],
  ['Remote work becomes normal', 'Offices empty out. Where you live matters less than it did.'],
  ['AI assistants arrive in every office', 'Routine work shrinks; people who adapt find new roles.'],
  ['Electric transport goes mainstream', 'Petrol stations close; new industries hire.'],
  ['Medicine leaps forward', 'Treatments that were experimental become routine.'],
  ['Platforms reshape work', 'Gig work spreads: more flexibility, less security.'],
  ['Renewable energy becomes cheapest', 'Whole regions retrain for new energy jobs.'],
] as const;
const SOCIAL = [
  ['A housing affordability crisis', 'A generation rents for longer and buys later, if at all.'],
  ['Mental health comes into the open', 'Asking for help stops being something to hide.'],
  ['The population ages', 'Care work grows; families stretch across generations.'],
  ['A wave of migration', 'Cities change character; new neighbours, new tensions, new energy.'],
  ['A cost-of-living squeeze', 'Prices rise faster than wages for several years.'],
  ['People move back to small towns', 'Remote work and high rents send families out of the cities.'],
] as const;
const REGIONAL: Record<string, { id: string; title: string; tone: 'positive' | 'negative' }[]> = {
  city: [{ id: 'tech-hub', title: 'A technology hub opens in the city', tone: 'positive' }, { id: 'rents-soar', title: 'City rents soar', tone: 'negative' }, { id: 'transit', title: 'A new metro line transforms their side of the city', tone: 'positive' }],
  town: [{ id: 'factory-closes', title: 'The town’s main employer closes', tone: 'negative' }, { id: 'new-campus', title: 'A university campus opens in town', tone: 'positive' }, { id: 'high-street', title: 'The high street empties out', tone: 'negative' }],
  suburb: [{ id: 'rail-link', title: 'A fast rail link reaches the suburb', tone: 'positive' }, { id: 'retail-park', title: 'A retail park replaces the local shops', tone: 'negative' }],
  rural: [{ id: 'broadband', title: 'Fast broadband finally reaches the valley', tone: 'positive' }, { id: 'farm-crisis', title: 'A farming crisis hits the region', tone: 'negative' }, { id: 'tourism', title: 'Tourism discovers the area', tone: 'positive' }],
};

/**
 * Employment, technology and social trends, and regional changes. Drawn from
 * a separate stream so the core cycle (and every simulation built on it)
 * is unchanged. Shared by both lives.
 */
function extendWorld(seed: string, startAge: number, endAge: number, setting: string, years: Map<number, WorldYear>, events: WorldEvent[]) {
  const rng = new Rng(`world/${seed}/ext`);
  const tech = [...TECHNOLOGY].sort((a, b) => rng.fork(`t/${a[0]}`).next() - rng.fork(`t/${b[0]}`).next());
  const social = [...SOCIAL].sort((a, b) => rng.fork(`s/${a[0]}`).next() - rng.fork(`s/${b[0]}`).next());
  let nextTech = rng.int(8, 16);
  let nextSocial = rng.int(12, 22);
  const regional = REGIONAL[setting] ?? REGIONAL.town;
  const regionalAges = new Map<number, (typeof regional)[number]>();
  for (const [i, ev] of regional.entries()) if (rng.fork(`r/${ev.id}`).chance(0.55)) regionalAges.set(rng.fork(`ra/${ev.id}`).int(10 + i * 12, 30 + i * 15), ev);
  for (let age = startAge; age <= endAge; age++) {
    const y = years.get(age)!;
    const r = rng.fork(age);
    y.employment = Math.max(-1, Math.min(1, y.boom * 0.8 - y.recession * 1.1 - y.disruption * 0.6 - y.technology * 0.2 + r.normal() * 0.12));
    if (age === nextTech && tech.length) {
      const [title, detail] = tech.shift()!;
      y.trend = title;
      events.push({ age, id: `world-tech-${age}`, type: 'technology', intensity: 0.5, title, detail });
      nextTech += r.int(8, 15);
    } else if (age === nextSocial && social.length) {
      const [title, detail] = social.shift()!;
      y.trend = title;
      events.push({ age, id: `world-social-${age}`, type: 'social', intensity: 0.5, title, detail });
      nextSocial += r.int(10, 18);
    }
    const reg = regionalAges.get(age);
    if (reg) {
      y.regional = reg;
      events.push({ age, id: `world-regional-${age}`, type: 'regional', intensity: 0.6, title: reg.title, detail: 'A change close to home that shapes who stays, who leaves and what work exists.' });
    }
  }
  events.sort((a, b) => a.age - b.age);
}
