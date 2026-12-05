/**
 * Cross-engine replay check (issue #3).
 *
 * Bundles the simulation engine, runs a set of seeds in Node (V8) and in real
 * browsers via Playwright (Chromium/V8, Firefox/SpiderMonkey, WebKit/JSC),
 * and fails if any engine produces a different fingerprint. Browsers that are
 * not installed are skipped unless REQUIRE_BROWSERS lists them, e.g.
 *   REQUIRE_BROWSERS=chromium,firefox,webkit node scripts/browser-replay.mjs
 */
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { build } from 'vite';

const require = createRequire(import.meta.url);
const required = (process.env.REQUIRE_BROWSERS ?? '').split(',').filter(Boolean);

let playwright;
try {
  playwright = require('playwright');
} catch {
  console.log('Playwright is not installed: skipping browser replay check.');
  process.exit(required.length ? 1 : 0);
}

const [bundle] = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, minify: false, lib: { entry: 'src/simulation/index.ts', formats: ['iife'], name: 'Ikilem', fileName: 'ikilem' } },
});
const code = bundle.output[0].code;

const CASES = [
  ...['REPLAY-1', 'REPLAY-2', 'REPLAY-3', 'K7Q2-M94X', 'FIXTURE-ONE'].map((seed) => ({ seed })),
  { seed: 'LEGACY-ONE', libraryVersion: 4 },
  { seed: 'CONTROLS-1', controls: { unpredictability: 'high', decisionFrequency: 'more' } },
  { seed: 'CONTROLS-2', controls: { unpredictability: 'low', sensitive: { death: 'alternative' } }, eventFrequency: 'eventful' },
];
const probe = `(${String((cases) =>
  cases.map(({ seed, ...extra }) => {
    const settings = { ...globalThis.Ikilem.DEFAULT_SETTINGS, masterSeed: seed, ...extra };
    const r = globalThis.Ikilem.simulatePair(globalThis.Ikilem.DEFAULT_PROFILE, settings, { A: { '*': 'auto' }, B: { '*': 'auto' } });
    return `${seed}: ${globalThis.Ikilem.fingerprint(r)}`;
  }),
)})(${JSON.stringify(CASES)})`;

const context = vm.createContext({ console, structuredClone });
vm.runInContext(`${code}\nglobalThis.Ikilem = Ikilem;`, context);
const reference = vm.runInContext(probe, context);
console.log(`node      ${reference.length} seeds`);

let failed = false;
let ran = 0;
for (const name of ['chromium', 'firefox', 'webkit']) {
  let browser;
  try {
    browser = await playwright[name].launch();
  } catch {
    console.log(`${name.padEnd(9)} not installed${required.includes(name) ? ' (required)' : ', skipped'}`);
    if (required.includes(name)) failed = true;
    continue;
  }
  const page = await browser.newPage();
  await page.addScriptTag({ content: `${code}\nwindow.Ikilem = Ikilem;` });
  const got = await page.evaluate(probe);
  await browser.close();
  ran++;
  const diffs = reference.filter((line, i) => line !== got[i]);
  console.log(`${name.padEnd(9)} ${diffs.length ? `MISMATCH on ${diffs.length} seed(s)` : 'identical'}`);
  for (const [i, line] of reference.entries()) if (line !== got[i]) console.log(`  node: ${line}\n  ${name}: ${got[i]}`);
  if (diffs.length) failed = true;
}
if (!ran && !required.length) console.log('No browsers available; nothing compared.');
process.exit(failed ? 1 : 0);
