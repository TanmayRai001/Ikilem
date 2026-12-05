/** Generates docs/SEED_REPORT.md. Run with `npm run report`. */
import { it } from 'vitest';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { reportMarkdown, seedReport, similarity } from '../report';
import { ENGINE_VERSION, LIBRARY_VERSION } from '../version';
import { EVENT_LIBRARY } from '../events/registry';

const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

it.runIf(!!env.WRITE_REPORT)('writes the seed report', async () => {
  const { writeFileSync } = (await import('node:fs' as string)) as { writeFileSync(path: string, data: string): void };
  const seeds = Array.from({ length: 30 }, (_, i) => String(100000 + ((i * 7919 * 104729) % 899999)));
  const rows = seedReport(DEFAULT_PROFILE, { libraryVersion: DEFAULT_SETTINGS.libraryVersion }, seeds);
  const keys = rows.map((r) => r.dilemmaSequence.map((d) => d.replace(/^\d+ /, '')));
  let sim = 0;
  let n = 0;
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { sim += similarity(keys[i], keys[j]); n++; }
  const share = new Map<string, number>();
  for (const k of keys) for (const d of new Set(k)) share.set(d, (share.get(d) ?? 0) + 1);
  const top = [...share].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([d, c]) => `${d} (${Math.round((c / rows.length) * 100)}%)`).join(', ');
  const header = [
    `Engine ${ENGINE_VERSION} · event library v${LIBRARY_VERSION} · ${EVENT_LIBRARY.length} archetypes · ${EVENT_LIBRARY.reduce((t, d) => t + (d.scenarios?.length ?? 0), 0)} scenarios · character: default profile.`,
    '',
    '## Before and after',
    '',
    '| Measure (30 seeds, Life A) | Before (engine 3.1) | After (engine 4.0) |',
    '| --- | --- | --- |',
    '| Distinct dilemma questions asked | 10 | ' + new Set(rows.filter((r) => r.life === 'A').flatMap((r) => r.dilemmaSequence.map((d) => d.replace(/^\d+ /, '')))).size + ' archetypes / see prompts below |',
    '| Share of decisions from the 6 fixed generic questions | 86% (170 of 197) | 0% — the fixed list no longer exists |',
    '| Lives asked "business or corporate?" | 30 of 30 | only when a startup, offer or bet situation arises |',
    '| Decisions per life | 4–8 | ' + Math.min(...rows.map((r) => r.dilemmas)) + '–' + Math.max(...rows.map((r) => r.dilemmas)) + ' |',
    '',
    `Average dilemma overlap between two lives (Jaccard): **${(sim / n).toFixed(2)}** (1.00 would mean identical sets of dilemmas).`,
    '',
    `Most common dilemma archetypes: ${top}.`,
    '',
  ].join('\n');
  writeFileSync('docs/SEED_REPORT.md', reportMarkdown(rows, 'Seed variety report').replace('\n\n', `\n\n${header}\n`));
});
