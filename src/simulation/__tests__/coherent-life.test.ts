import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { causalEdges, causalProfile, chainFor, shapingChain } from '../causality';
import { retrospective } from '../comparison';
import { prioritiesByStage, topAmbitions } from '../ambitions';
import { EVENT_BY_ID } from '../events/registry';
import { sensitiveTags, themeOfDef } from '../events/themes';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { SKIP_EVENT, type DecisionMap, type LifeResult, type SimulationSettings } from '../types';

const AUTO: DecisionMap = { '*': 'auto' };
const SEEDS = Array.from({ length: 20 }, (_, i) => `COHERENT-${i * 31}`);
const S = (masterSeed: string, extra: Partial<SimulationSettings> = {}): SimulationSettings => ({ ...DEFAULT_SETTINGS, masterSeed, ...extra });
const pairs = SEEDS.map((seed) => simulatePair(DEFAULT_PROFILE, S(seed), { A: AUTO, B: AUTO }));
const lives: LifeResult[] = pairs.flatMap((p) => [p.A, p.B]);
const final = (r: LifeResult) => r.years.at(-1)!.state;

describe('persistent people', () => {
  it('keeps a registry of people with identity, personality, goals and memories', () => {
    for (const r of lives) {
      const npcs = Object.values(final(r).npcs);
      expect(npcs.length).toBeGreaterThan(2);
      for (const n of npcs) {
        expect(n.name && n.background && n.goals.length && n.roles.length).toBeTruthy();
        for (const k of ['warmth', 'ambition', 'reliability', 'volatility'] as const) expect(n.personality[k]).toBeGreaterThanOrEqual(0);
        const ids = new Set(r.events.map((e) => e.id));
        for (const m of n.memories) expect(ids.has(m.eventId), `${n.name}: ${m.title}`).toBe(true);
      }
    }
  });

  it('brings people back after many years, and lets them take on new roles', () => {
    const reappear = lives.filter((r) => Object.values(final(r).npcs).some((n) => n.memories.length > 1 && n.memories.at(-1)!.age - n.memories[0].age >= 10));
    expect(reappear.length / lives.length).toBeGreaterThan(0.8);
    const roleChange = lives.filter((r) => Object.values(final(r).npcs).some((n) => new Set(n.roles).size > 1));
    expect(roleChange.length).toBeGreaterThan(5);
    const childhoodFriendLater = lives.filter((r) => Object.values(final(r).npcs).some((n) => n.metAge < 18 && n.memories.some((m) => m.age >= 30)));
    expect(childhoodFriendLater.length).toBeGreaterThan(3);
  });

  it('records who took part in each moment, and their relationships evolve', () => {
    const withPeople = lives.flatMap((r) => r.events.filter((e) => e.people?.length));
    expect(withPeople.length).toBeGreaterThan(100);
    const closenessChanged = lives.some((r) => {
      const a = r.years.find((y) => y.age === 30)?.state.npcs ?? {};
      const b = final(r).npcs;
      return Object.keys(a).some((k) => b[k] && Math.abs(b[k].closeness - a[k].closeness) > 5);
    });
    expect(closenessChanged).toBe(true);
  });
});

describe('butterfly effect', () => {
  it('only draws links the simulation recorded, always pointing forward in time', () => {
    for (const r of lives.slice(0, 10)) {
      const byId = new Map(r.events.map((e) => [e.id, e]));
      for (const x of causalEdges(r)) {
        const to = byId.get(x.to)!;
        const from = byId.get(x.from)!;
        expect(from && to).toBeTruthy();
        expect(from.age).toBeLessThanOrEqual(to.age);
        const recorded = to.cause === x.from || (to.factors ?? []).some((f) => f.ref === x.from);
        expect(recorded, `${from.title} → ${to.title}`).toBe(true);
      }
    }
  });

  it('builds chains, profiles and the shaping graph for inspection', () => {
    let delayed = 0;
    for (const r of lives.slice(0, 10)) {
      const d = r.events.find((e) => e.kind === 'decision')!;
      const chain = chainFor(r, d.id);
      expect(chain.nodes.some((n) => n.id === d.id)).toBe(true);
      const p = causalProfile(r, d.id)!;
      expect(p.origins.length).toBeGreaterThan(0); // every decision is raised by a situation
      for (const o of p.opportunities) if (o.happened) expect(r.events.some((e) => e.factors?.some((f) => f.ref === d.id))).toBe(true);
      delayed += r.events.reduce((t, e) => t + (causalProfile(r, e.id)?.delayed.length ?? 0), 0);
      expect(shapingChain(r).edges.length).toBeGreaterThan(0);
    }
    expect(delayed).toBeGreaterThan(10);
  });
});

describe('ambitions', () => {
  it('start from the character, change through life and are tracked by stage', () => {
    let changed = 0;
    for (const r of lives) {
      const first = topAmbitions(r.years[0].state, 1)[0].id;
      const last = topAmbitions(final(r), 1)[0].id;
      if (first !== last) changed++;
      expect(prioritiesByStage(r).length).toBe(7);
    }
    expect(changed / lives.length).toBeGreaterThan(0.5);
    const achiever = simulateLife({ ...DEFAULT_PROFILE, value: 'achievement', attributes: { ...DEFAULT_PROFILE.attributes, ambition: 95 } }, S('AMB'), 'A', AUTO);
    expect(topAmbitions(achiever.years[0].state, 2).map((a) => a.id)).toContain('achievement');
  });
});

describe('shared world', () => {
  it('gives both lives the same world, whatever their decisions', () => {
    const a = simulatePair(DEFAULT_PROFILE, S('WORLD'), { A: AUTO, B: AUTO });
    const b = simulatePair(DEFAULT_PROFILE, S('WORLD'), { A: { ...AUTO, 'school-ends@18': 'work' }, B: { '*': 'auto' } });
    expect(JSON.stringify(a.world)).toEqual(JSON.stringify(b.world));
    expect(a.world.some((w) => w.type === 'technology' || w.type === 'social')).toBe(true);
  });

  it('includes employment, trends and regional change, and depends on the region', () => {
    const city = simulatePair({ ...DEFAULT_PROFILE, setting: 'city' }, S('REGION-1'), { A: AUTO, B: AUTO }).world;
    const rural = simulatePair({ ...DEFAULT_PROFILE, setting: 'rural' }, S('REGION-1'), { A: AUTO, B: AUTO }).world;
    const regional = (w: typeof city) => w.filter((x) => x.type === 'regional').map((x) => x.title).join('|');
    expect(regional(city)).not.toEqual(regional(rural));
    // The core economic cycle is the same everywhere.
    const core = (w: typeof city) => w.filter((x) => ['recession', 'boom', 'disruption'].includes(x.type)).map((x) => x.id).join('|');
    expect(core(city)).toEqual(core(rural));
  });
});

describe('ordinary years', () => {
  it('fills uneventful years with ordinary life, never dramatic ones', () => {
    for (const r of lives) {
      const routine = r.events.filter((e) => e.kind === 'routine');
      expect(routine.length).toBeGreaterThan(15);
      for (const e of routine) {
        const sameYear = r.events.filter((x) => x.age === e.age);
        expect(sameYear.some((x) => x.kind === 'decision' || (x.defId && x.magnitude !== 'minor'))).toBe(false);
      }
    }
  });
});

describe('controls and sensitive content', () => {
  it('switched-off areas and excluded sensitive content never occur, and replay exactly', () => {
    const controls = { disabledThemes: ['crime', 'health'], sensitive: { death: 'exclude' as const, substance: 'exclude' as const } };
    for (const seed of SEEDS.slice(0, 8)) {
      const r = simulateLife(DEFAULT_PROFILE, S(seed, { controls }), 'A', AUTO);
      for (const e of r.events.filter((x) => x.defId && !EVENT_BY_ID[x.defId].milestone)) {
        expect(['crime', 'health']).not.toContain(themeOfDef(EVENT_BY_ID[e.defId!]));
        expect(sensitiveTags(e.defId!).some((t) => t === 'death' || t === 'substance')).toBe(false);
      }
      expect(JSON.stringify(simulateLife(DEFAULT_PROFILE, S(seed, { controls }), 'A', AUTO))).toEqual(JSON.stringify(r));
    }
  });

  it('a gentler narrative keeps the event but changes its wording', () => {
    let softened = 0;
    for (const seed of SEEDS) {
      const r = simulateLife(DEFAULT_PROFILE, S(seed, { controls: { sensitive: { death: 'alternative' } } }), 'A', AUTO);
      const deaths = r.events.filter((e) => e.defId && sensitiveTags(e.defId).includes('death'));
      for (const e of deaths) expect(e.title).toBe('A loss');
      softened += deaths.length;
    }
    expect(softened).toBeGreaterThan(0);
  });

  it('skipping a sensitive event removes it without penalty and leaves the past untouched', () => {
    let tested = 0;
    for (const seed of SEEDS) {
      const base = simulateLife(DEFAULT_PROFILE, S(seed), 'A', AUTO);
      const e = base.events.find((x) => x.sensitive?.length && x.defId);
      if (!e) continue;
      const key = `${e.defId}@${e.age}`;
      const skipped = simulateLife(DEFAULT_PROFILE, S(seed), 'A', { ...AUTO, [key]: SKIP_EVENT });
      expect(skipped.events.some((x) => x.defId === e.defId && x.age === e.age)).toBe(false);
      expect(JSON.stringify(skipped.events.filter((x) => x.age < e.age))).toEqual(JSON.stringify(base.events.filter((x) => x.age < e.age)));
      // No penalty: the event's own effects are absent that year.
      const before = base.years.find((y) => y.age === e.age - 1)!.state;
      const after = skipped.years.find((y) => y.age === e.age - 1)!.state;
      expect(JSON.stringify(after)).toEqual(JSON.stringify(before));
      tested++;
    }
    expect(tested).toBeGreaterThan(5);
  });

  it('decision frequency and unpredictability work as described', () => {
    const count = (extra: Partial<SimulationSettings>) => SEEDS.slice(0, 8).reduce((t, seed) => t + simulateLife(DEFAULT_PROFILE, S(seed, extra), 'A', AUTO).events.filter((e) => e.kind === 'decision').length, 0);
    expect(count({ controls: { decisionFrequency: 'fewer' } })).toBeLessThan(count({ controls: { decisionFrequency: 'more' } }));
    const random = (extra: Partial<SimulationSettings>) => SEEDS.slice(0, 8).reduce((t, seed) => t + simulateLife(DEFAULT_PROFILE, S(seed, extra), 'A', AUTO).events.filter((e) => e.defId && e.origin === 'random').length, 0);
    expect(random({ controls: { unpredictability: 'low' } })).toBeLessThan(random({ controls: { unpredictability: 'high' } }));
  }, 20000);
});

describe('retrospective from history', () => {
  it('is generated from the recorded life, not written in advance', () => {
    const seen = new Set<string>();
    for (const r of lives.slice(0, 10)) {
      const retro = retrospective(r, DEFAULT_PROFILE.attributes)!;
      const ids = new Set(r.events.map((e) => e.id));
      for (const m of retro.memories) expect(ids.has(m.id)).toBe(true);
      for (const p of retro.people) expect(final(r).npcs[p.name]).toBeDefined();
      for (const d of retro.difficultPeriods) expect(r.years.find((y) => y.age === d.from)).toBeDefined();
      expect(retro.priorities.length).toBe(7);
      expect(retro.memories.length).toBeGreaterThan(5);
      seen.add(JSON.stringify([retro.people.map((p) => p.name), retro.memories.map((m) => m.title)]));
    }
    expect(seen.size).toBe(10);
  });
});
