import type { Rng } from './rng';
import type { LifeState } from './types';

/**
 * The people in a life. Names are drawn from the life's own seeded stream the
 * first time a role is needed and then kept, so the partner who leaves at 29
 * is the same person who calls again at 41. Life A and Life B meet different
 * people because their streams differ.
 */
const NAMES = [
  'Maya', 'Jonah', 'Amara', 'Luca', 'Noor', 'Theo', 'Ines', 'Kofi', 'Hana', 'Mateo', 'Freya', 'Ravi', 'Leila', 'Owen', 'Sana', 'Felix',
  'Aiko', 'Daniel', 'Zara', 'Tomas', 'Priya', 'Elias', 'Mina', 'Samuel', 'Ada', 'Karim', 'Lena', 'Hugo', 'Yara', 'Marcus', 'Nadia', 'Ivo',
  'Chloe', 'Arjun', 'Selin', 'Oscar', 'Mei', 'Rafael', 'Esme', 'Tariq', 'Clara', 'Jun', 'Rosa', 'Malik', 'Signe', 'Diego', 'Asha', 'Nils',
  'Imani', 'Pavel', 'Lucia', 'Omar', 'Wren', 'Kenji', 'Ayla', 'Bruno', 'Talia', 'Emeka', 'Iris', 'Stefan', 'Farah', 'Lars', 'Nia', 'Andre',
  'Joanna', 'Idris', 'Mila', 'Ezra', 'Soraya', 'Viktor', 'Paloma', 'Kai', 'Greta', 'Femi', 'Elif', 'Adrian', 'Ruth', 'Sami', 'Vera', 'Caleb',
];

export type Role =
  | 'partner' | 'ex' | 'friend' | 'sibling' | 'mentor' | 'colleague' | 'boss' | 'cofounder' | 'cousin' | 'neighbour' | 'stranger' | 'investor' | 'child';

export interface Cast {
  /** A recurring person: created once, then remembered for the rest of this life. */
  person(role: Role): string;
  /** A one-off person who appears only in this moment. */
  fresh(): string;
  pick<T>(items: readonly T[]): T;
  /** A rounded amount of money in [min, max]. */
  money(min: number, max: number): number;
}

export function castFor(s: LifeState, stream: Rng): Cast {
  const taken = () => new Set(Object.values(s.people));
  const draw = (key: string) => {
    const r = stream.fork(`name/${key}`);
    const used = taken();
    for (let i = 0; i < 12; i++) {
      const n = r.pick(NAMES);
      if (!used.has(n)) return n;
    }
    return r.pick(NAMES);
  };
  let fresh = 0;
  const local = stream.fork('local');
  return {
    person(role) {
      if (!s.people[role]) s.people[role] = draw(`${role}/${s.age}`);
      return s.people[role]!;
    },
    fresh: () => draw(`fresh/${s.age}/${fresh++}`),
    pick: (items) => local.pick(items),
    money: (min, max) => Math.round(local.range(min, max) / 1000) * 1000,
  };
}

/** Keeps the cast consistent with relationship changes made anywhere in the engine. */
export function syncPeople(s: LifeState) {
  const together = s.relationship.status !== 'single' && s.relationship.status !== 'separated';
  if (!together && s.people.partner) {
    s.people.ex = s.people.partner;
    delete s.people.partner;
  }
}
