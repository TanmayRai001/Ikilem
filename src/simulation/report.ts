import { simulatePair } from './engine';
import { EVENT_BY_ID } from './events/registry';
import { themeOfDef } from './events/themes';
import type { DecisionMap, LifeResult, Profile, SimulationSettings } from './types';

/** The nine broad themes of a life, for reporting variety. */
export const themeOf = (defId: string): string => (EVENT_BY_ID[defId] ? themeOfDef(EVENT_BY_ID[defId]) : 'other');

/**
 * Seed report: what a life actually contained, so variety and repetition can
 * be measured rather than judged by eye. Used by the tests and by
 * `npm run report`.
 */
export interface LifeSummary {
  seed: string;
  life: 'A' | 'B';
  categories: string[];
  archetypes: number;
  scenarios: number;
  dilemmas: number;
  automatic: number;
  repeatedArchetypes: string[];
  repeatedPrompts: number;
  quietYears: number;
  positive: number;
  negative: number;
  turningPoints: string[];
  dilemmaSequence: string[];
}

export function summarise(seed: string, life: LifeResult): LifeSummary {
  const lib = life.events.filter((e) => e.defId);
  const decisions = life.events.filter((e) => e.kind === 'decision');
  const counts = new Map<string, number>();
  for (const e of lib) counts.set(e.defId!, (counts.get(e.defId!) ?? 0) + 1);
  const prompts = decisions.map((d) => d.choice?.prompt ?? '');
  return {
    seed,
    life: life.life,
    categories: [...new Set(lib.map((e) => themeOf(e.defId!)))].sort(),
    archetypes: counts.size,
    scenarios: new Set(lib.map((e) => `${e.defId}:${e.scenario}`)).size,
    dilemmas: decisions.length,
    automatic: lib.length - decisions.length,
    repeatedArchetypes: [...counts].filter(([, n]) => n > 1).map(([id, n]) => `${id}×${n}`),
    repeatedPrompts: prompts.length - new Set(prompts).size,
    quietYears: life.years.filter((y) => !y.events.some((e) => e.defId && e.magnitude !== 'minor')).length,
    positive: lib.filter((e) => e.tone === 'positive').length,
    negative: lib.filter((e) => e.tone === 'negative').length,
    turningPoints: lib.filter((e) => e.magnitude === 'major').map((e) => `${e.age} ${e.title}`),
    dilemmaSequence: decisions.map((d) => `${d.age} ${EVENT_BY_ID[d.dilemmaId!.split('@')[0]]?.label ?? d.dilemmaId}`),
  };
}

export function seedReport(profile: Profile, settings: Omit<SimulationSettings, 'masterSeed'>, seeds: string[], decisions: DecisionMap = { '*': 'auto' }): LifeSummary[] {
  return seeds.flatMap((seed) => {
    const r = simulatePair(profile, { ...settings, masterSeed: seed }, { A: decisions, B: decisions });
    return [summarise(seed, r.A), summarise(seed, r.B)];
  });
}

/** Jaccard similarity of two sets (1 = identical). */
export function similarity<T>(a: Iterable<T>, b: Iterable<T>): number {
  const A = new Set(a);
  const B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 1;
}

export function reportMarkdown(rows: LifeSummary[], title: string): string {
  const avg = (f: (r: LifeSummary) => number) => (rows.reduce((t, r) => t + f(r), 0) / rows.length).toFixed(1);
  const lines = [
    `# ${title}`,
    '',
    `${rows.length} lives (${rows.length / 2} seeds × Life A and B), "character decides" for every dilemma.`,
    '',
    `Averages per life: ${avg((r) => r.archetypes)} distinct archetypes · ${avg((r) => r.dilemmas)} dilemmas · ${avg((r) => r.automatic)} automatic events · ${avg((r) => r.repeatedArchetypes.length)} repeated archetypes · ${avg((r) => r.quietYears)} quiet years of 81 · ${avg((r) => r.turningPoints.length)} turning points.`,
    '',
    '| Seed | Life | Categories | Archetypes | Dilemmas | Automatic | Repeated archetypes | Repeated prompts | Major turning points |',
    '| --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |',
    ...rows.map((r) => `| ${r.seed} | ${r.life} | ${r.categories.join(', ')} | ${r.archetypes} | ${r.dilemmas} | ${r.automatic} | ${r.repeatedArchetypes.join(', ') || '—'} | ${r.repeatedPrompts} | ${r.turningPoints.join('; ') || '—'} |`),
    '',
    '## Dilemma sequences (first eight per life)',
    '',
    ...rows.map((r) => `- **${r.seed} ${r.life}:** ${r.dilemmaSequence.slice(0, 8).join(' → ')}`),
    '',
  ];
  return lines.join('\n');
}
