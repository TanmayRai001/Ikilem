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
}

export interface World {
  years: Map<number, WorldYear>;
  events: WorldEvent[];
  at(age: number): WorldYear;
}

const CALM = (age: number): WorldYear => ({ age, recession: 0, boom: 0, disruption: 0, housing: 0, marketReturn: 0.04, political: 0, technology: 0, environment: 0 });

/**
 * Generates the macro-economic backdrop for the whole lifespan from the seed.
 * The world is identical for Life A and Life B: only their exposure differs.
 */
export function generateWorld(seed: string, startAge: number, endAge: number): World {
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

  return { years, events, at: (age) => years.get(age) ?? CALM(age) };
}
