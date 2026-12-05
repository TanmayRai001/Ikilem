import { Rng, hashString } from './rng';
import type { LifeEvent, LifeState, Npc, Tone } from './types';

/**
 * The people in a life.
 *
 * Every named person is a persistent character (`LifeState.npcs`) with a
 * personality, background, goals, circumstances that change over the years,
 * a relationship to the protagonist (closeness, trust, status) and memories
 * of the moments they shared. Roles (`LifeState.people`: partner, friend,
 * cofounder…) point at names in that registry. Nobody is disposable: a
 * stranger met once stays in the registry and can come back decades later.
 *
 * Library v5+ lets the cast reuse dormant people (a childhood friend becomes a
 * co-founder, an acquaintance returns). Earlier library versions keep the
 * original naming so saved simulations replay exactly.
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

/** Roles that describe family: they never go dormant through neglect. */
const FAMILY = new Set(['sibling', 'cousin', 'child']);

const BACKGROUNDS: Record<string, string[]> = {
  friend: ['grew up two streets away', 'sat next to them on the first day of school', 'met them through a shared love of music', 'was the new kid in class the same year'],
  partner: ['works in a hospital lab', 'runs a small bakery', 'teaches secondary school maths', 'is an architect who sketches on napkins', 'restores old furniture'],
  sibling: ['is the family’s peacemaker', 'has always been the rebellious one', 'followed them everywhere as a child', 'left home young and came back changed'],
  colleague: ['joined the company the same week', 'knows where every file is kept', 'is quietly brilliant and quietly overlooked'],
  boss: ['came up from the shop floor', 'was parachuted in from head office', 'remembers everyone’s birthday and nobody’s holidays'],
  mentor: ['retired early from a stellar career', 'has seen every mistake twice', 'took a chance on them once'],
  cofounder: ['has more ideas than sleep', 'is good with numbers and bad with people', 'once sold a company and lost everything after'],
  investor: ['made a fortune young', 'backs people, not ideas', 'is famous for walking away from deals'],
  cousin: ['grew up in the countryside', 'is the cousin everyone compares them to'],
  default: ['lives across town', 'moved here from abroad', 'grew up nearby', 'is a friend of a friend'],
};
const GOALS = ['financial independence', 'family approval', 'love', 'professional achievement', 'freedom', 'recognition', 'travel', 'helping others', 'stability', 'personal fulfilment'];
const DEVELOPMENTS = [
  'has moved to another city', 'has married', 'has had a child', 'has changed careers', 'is going through a divorce', 'has been promoted',
  'is struggling financially', 'has started a business', 'has been unwell', 'has gone back to study', 'has moved abroad', 'is caring for a parent',
];

export interface Cast {
  /** A recurring person: created once, then remembered for the rest of this life. */
  person(role: Role): string;
  /** Someone new in this moment. They join the registry and may return later. */
  fresh(): string;
  /** Brings back someone from the past who fits, if anyone does (library v5+). */
  reunite(test: (n: Npc) => boolean, role?: Role): string | undefined;
  pick<T>(items: readonly T[]): T;
  /** A rounded amount of money in [min, max]. */
  money(min: number, max: number): number;
  /** Names that took part in this moment. */
  readonly involved: string[];
}

function makeNpc(name: string, role: string, s: LifeState, lifeKey: string): Npc {
  const r = new Rng(`npc/${lifeKey}/${name}`);
  const bg = BACKGROUNDS[role] ?? BACKGROUNDS.default;
  const goals = [r.pick(GOALS)];
  if (r.chance(0.5)) goals.push(r.pick(GOALS.filter((g) => g !== goals[0])));
  return {
    id: name,
    name,
    role,
    roles: [role],
    personality: { warmth: r.int(15, 95), ambition: r.int(10, 95), reliability: r.int(15, 95), volatility: r.int(5, 85) },
    background: r.pick(bg),
    goals,
    circumstances: 'getting on with life',
    closeness: FAMILY.has(role) ? 60 : role === 'partner' ? 70 : role === 'stranger' ? 15 : 35,
    trust: 55,
    status: 'active',
    metAge: s.age,
    lastSeen: s.age,
    ageOffset: role === 'mentor' || role === 'boss' || role === 'investor' ? r.int(12, 30) : role === 'child' ? -r.int(25, 40) : r.int(-6, 6),
    memories: [],
  };
}

export function castFor(s: LifeState, stream: Rng, opts: { lifeKey: string; coherent: boolean }): Cast {
  const taken = () => new Set([...Object.values(s.people), ...(opts.coherent ? Object.keys(s.npcs) : [])]);
  const draw = (key: string) => {
    const r = stream.fork(`name/${key}`);
    const used = taken();
    for (let i = 0; i < 12; i++) {
      const n = r.pick(NAMES);
      if (!used.has(n)) return n;
    }
    return r.pick(NAMES);
  };
  const involved: string[] = [];
  const touch = (name: string, role: string) => {
    if (!s.npcs[name]) s.npcs[name] = makeNpc(name, role, s, opts.lifeKey);
    if (!involved.includes(name)) involved.push(name);
    return name;
  };
  let fresh = 0;
  const local = stream.fork('local');
  const recall = stream.fork('recall');
  const cast: Cast = {
    involved,
    person(role) {
      if (!s.people[role]) {
        // A familiar face can step into a new role (a friend becomes a co-founder).
        const promoted = opts.coherent ? recruit(s, role, recall) : undefined;
        s.people[role] = promoted ?? draw(`${role}/${s.age}`);
      }
      return touch(s.people[role]!, role);
    },
    fresh() {
      if (opts.coherent && recall.chance(0.3)) {
        const back = dormant(s, (n) => s.age - n.lastSeen >= 4);
        if (back.length) return touch(recall.pick(back).name, 'acquaintance');
      }
      return touch(draw(`fresh/${s.age}/${fresh++}`), 'acquaintance');
    },
    reunite(test, role) {
      if (!opts.coherent) return undefined;
      const options = dormant(s, test);
      if (!options.length) return undefined;
      const n = recall.pick(options);
      if (role) s.people[role] = n.name;
      return touch(n.name, role ?? n.role);
    },
    pick: (items) => local.pick(items),
    money: (min, max) => Math.round(local.range(min, max) / 1000) * 1000,
  };
  return cast;
}

/** People not currently holding a role, in registry order (deterministic). */
function dormant(s: LifeState, test: (n: Npc) => boolean): Npc[] {
  const active = new Set(Object.values(s.people));
  return Object.values(s.npcs).filter((n) => !active.has(n.name) && n.status !== 'lost' && test(n));
}

const RECRUIT_FROM: Partial<Record<Role, string[]>> = {
  cofounder: ['friend', 'colleague', 'acquaintance'],
  mentor: ['boss', 'acquaintance'],
  investor: ['acquaintance', 'boss'],
  colleague: ['friend', 'acquaintance'],
  friend: ['acquaintance', 'colleague'],
};
function recruit(s: LifeState, role: Role, r: Rng): string | undefined {
  const from = RECRUIT_FROM[role];
  if (!from || !r.chance(0.45)) return undefined;
  const options = dormant(s, (n) => n.roles.some((x) => from.includes(x)) && n.closeness >= 25);
  return options.length ? r.pick(options).name : undefined;
}

/** Keeps roles and the registry consistent with relationship changes made anywhere in the engine. */
export function syncPeople(s: LifeState, lifeKey = 'life') {
  const together = s.relationship.status !== 'single' && s.relationship.status !== 'separated';
  if (!together && s.people.partner) {
    s.people.ex = s.people.partner;
    delete s.people.partner;
  }
  for (const [role, name] of Object.entries(s.people)) {
    if (!name) continue;
    const n = (s.npcs[name] ??= makeNpc(name, role, s, lifeKey));
    if (n.role !== role) {
      n.role = role;
      if (!n.roles.includes(role)) n.roles.push(role);
    }
    if (n.status === 'dormant') n.status = 'active';
  }
}

/** Records a shared moment on everyone who took part, and how it changed the relationship. */
export function remember(s: LifeState, names: string[], e: LifeEvent) {
  const shift: Record<Tone, number> = { positive: 6, negative: -5, mixed: 1, neutral: 2 };
  for (const name of names) {
    const n = s.npcs[name];
    if (!n) continue;
    n.memories.push({ age: e.age, eventId: e.id, title: e.title, tone: e.tone });
    if (n.memories.length > 14) n.memories.splice(1, 1); // keep the first meeting and the most recent
    n.closeness = clamp(n.closeness + shift[e.tone] + (e.kind === 'decision' ? 2 : 0));
    n.lastSeen = e.age;
    if (n.status === 'dormant') n.status = 'active';
  }
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/**
 * One year in the lives of the people around them: closeness drifts without
 * contact, people go quiet and later resurface, and their own circumstances
 * change. Purely bookkeeping for library v4; v5 events read it.
 */
export function advancePeople(s: LifeState, stream: Rng): string[] {
  const news: string[] = [];
  const active = new Set(Object.values(s.people));
  for (const n of Object.values(s.npcs)) {
    if (n.status === 'lost') continue;
    const r = stream.fork(`npc/${n.name}`);
    const holding = active.has(n.name);
    const family = FAMILY.has(n.role);
    if (!holding && !family && s.age - n.lastSeen > 2) n.closeness = clamp(n.closeness - 1.5);
    if (holding && n.role === 'partner') n.closeness = clamp(n.closeness * 0.7 + s.relationship.quality * 0.3);
    if (!holding && !family && n.status === 'active' && s.age - n.lastSeen > 5) n.status = 'dormant';
    if (n.closeness < 8 && n.trust < 30 && n.status !== 'estranged') n.status = 'estranged';
    // Their own lives move on.
    if (r.chance(0.06 + n.personality.ambition * 0.0006)) {
      n.circumstances = r.pick(DEVELOPMENTS);
      if (holding || n.closeness > 55) news.push(`${n.name} ${n.circumstances}`);
    }
  }
  return news;
}

export const nameHash = (name: string) => hashString(name);
