import { Rng, normalizeSeed } from './rng';
import type { LifeId } from './types';

/**
 * SeedManager. One master identifier per simulation; every random stream is
 * derived from it by key, so streams never interfere with each other:
 *
 *   init/<master>          the shared starting point (birth state, random luck)
 *   world/<master>         the historical era both lives share (recessions etc.)
 *   life/<master>/<A|B>    each life's personal fortune, independent of the other
 *     .../y<age>/ev/<id>   one stream per event per year (see events/generator.ts)
 */
export function streamsFor(masterSeed: string) {
  const master = normalizeSeed(masterSeed);
  return {
    master,
    init: () => new Rng(`init/${master}`),
    worldKey: master,
    life: (life: LifeId) => new Rng(`life/${master}/${life}`),
  };
}
