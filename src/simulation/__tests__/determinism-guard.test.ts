import { describe, expect, it } from 'vitest';

/**
 * Determinism guard. The simulation must produce bit-identical results in
 * every JavaScript engine, so engine code may only use basic arithmetic and
 * the seeded RNG. This test reads the engine's source and fails on anything
 * whose result can differ between engines or between runs.
 */
const sources = import.meta.glob(['../**/*.ts', '!../__tests__/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const FORBIDDEN: { re: RegExp; why: string }[] = [
  { re: /Math\.random\s*\(/, why: 'unseeded randomness' },
  { re: /Math\.(pow|exp|expm1|log|log2|log10|log1p|sin|cos|tan|asin|acos|atan|atan2|sinh|cosh|tanh|asinh|acosh|atanh|cbrt|hypot)\b/, why: 'implementation-approximated maths' },
  { re: /[\w)\]]\s*\*\*\s*[\w(]/, why: 'the ** operator (implementation-approximated)' },
  { re: /\bnew Date\b|\bDate\.now\b|\bperformance\.now\b/, why: 'wall-clock time' },
  { re: /\.toLocale\w*\(/, why: 'locale-dependent formatting' },
];

/** Places where a forbidden construct is deliberate and safe. */
const ALLOWED: Record<string, RegExp[]> = {
  '../rng.ts': [/Math\.random/], // createSeed(): only for brand-new seeds, never inside a simulation
  '../persistence.ts': [/new Date/], // timestamps on saved records, not part of the outcome
};

/** Removes comments and string/template literals so prose cannot trigger the guard. */
function code(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/`(?:\\.|[^`\\])*`/g, '``')
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""');
}

describe('determinism guard', () => {
  it('finds the engine sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(30);
    expect(Object.keys(sources)).toContain('../engine.ts');
  });

  it('engine code uses only engine-independent operations', () => {
    const problems: string[] = [];
    for (const [file, src] of Object.entries(sources)) {
      code(src).split('\n').forEach((line, i) => {
        for (const { re, why } of FORBIDDEN) {
          if (!re.test(line)) continue;
          if (ALLOWED[file]?.some((ok) => ok.test(line))) continue;
          problems.push(`${file.replace('../', 'src/simulation/')}:${i + 1} ${why}: ${line.trim()}`);
        }
      });
    }
    expect(problems).toEqual([]);
  });

  it('would catch a violation', () => {
    expect(FORBIDDEN.some(({ re }) => re.test(code('const x = Math.random();')))).toBe(true);
    expect(FORBIDDEN.some(({ re }) => re.test(code('const y = a ** 2;')))).toBe(true);
    expect(FORBIDDEN.some(({ re }) => re.test(code("const s = 'Math.random() in a string';")))).toBe(false);
  });
});
