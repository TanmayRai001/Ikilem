/**
 * End-to-end check: skipping a sensitive event from the timeline, on desktop
 * and on an iPhone 13 viewport (roadmap item, issue #17).
 *
 * The engine is bundled and run in Node to find a seed whose Life A contains
 * a sensitive event, so the test follows the engine instead of hard-coding
 * one. The app is then served by Vite, seeded through localStorage, and driven
 * with Chromium. Screenshots go to E2E_SCREENSHOTS if it is set.
 *   node scripts/e2e-skip-event.mjs
 */
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { build, createServer } from 'vite';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.log('Playwright is not installed: skipping end-to-end check.');
  process.exit(process.env.REQUIRE_BROWSERS ? 1 : 0);
}

const STORAGE_KEY = 'parallel-life/v3';
const SKIP = '__skip__';

// 1. Find a life with a sensitive event.
const [bundle] = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, minify: false, lib: { entry: 'src/simulation/index.ts', formats: ['iife'], name: 'Ikilem', fileName: 'ikilem' } },
});
const context = vm.createContext({ console, structuredClone });
vm.runInContext(`${bundle.output[0].code}\nglobalThis.Ikilem = Ikilem;`, context);
const target = vm.runInContext(
  `(() => {
    const I = globalThis.Ikilem;
    for (let i = 0; i < 200; i++) {
      const settings = { ...I.DEFAULT_SETTINGS, masterSeed: 'E2E-SKIP-' + i };
      const r = I.simulatePair(I.DEFAULT_PROFILE, settings, { A: { '*': 'auto' }, B: { '*': 'auto' } });
      const e = r.A.events.find((x) => x.defId && x.sensitive && x.sensitive.length);
      if (e) return { settings, profile: I.DEFAULT_PROFILE, title: e.title, age: e.age, defId: e.defId };
    }
    return null;
  })()`,
  context,
);
if (!target) throw new Error('no seed with a sensitive event found');
console.log(`seed ${target.settings.masterSeed}: "${target.title}" at ${target.age} (${target.defId})`);

const saved = {
  profile: target.profile,
  settings: target.settings,
  decisions: { A: { '*': 'auto' }, B: { '*': 'auto' } },
  progressAge: 80,
  speed: 'normal',
};

// 2. Serve the app and drive it.
const server = await createServer({ logLevel: 'silent', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/#simulation`;
const shots = process.env.E2E_SCREENSHOTS;

const viewports = [
  { name: 'desktop', options: { viewport: { width: 1280, height: 800 } } },
  { name: 'iphone-13', options: { ...playwright.devices['iPhone 13'] } },
];

let failed = false;
const browser = await playwright.chromium.launch();
for (const { name, options } of viewports) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, [STORAGE_KEY, JSON.stringify(saved)]);
  const page = await ctx.newPage();
  const marker = page.locator(`button[aria-label^="Life A, age ${target.age},"][aria-label*=${JSON.stringify(target.title)}]`);
  try {
    await page.goto(url);
    await marker.first().waitFor({ state: 'attached', timeout: 15000 });
    await marker.first().dispatchEvent('click');
    const skip = page.getByRole('button', { name: 'Skip this event' });
    await skip.waitFor({ timeout: 10000 });
    if (shots) await page.screenshot({ path: `${shots}/${name}-before.png` });
    await skip.click();
    await page.waitForFunction((label) => ![...document.querySelectorAll('button[aria-label]')].some((b) => b.getAttribute('aria-label').includes(label)), target.title, { timeout: 10000 });
    if (shots) await page.screenshot({ path: `${shots}/${name}-after.png` });

    // The choice is stored as the skip marker, and survives a reload.
    await page.waitForFunction(([key, k]) => JSON.parse(localStorage.getItem(key) ?? '{}').decisions?.A?.[k] !== undefined, [STORAGE_KEY, `${target.defId}@${target.age}`], { timeout: 5000 });
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).decisions.A, STORAGE_KEY);
    if (stored[`${target.defId}@${target.age}`] !== SKIP) throw new Error(`stored decision is ${stored[`${target.defId}@${target.age}`]}, expected ${SKIP}`);
    await page.reload();
    await page.waitForSelector('button[aria-label^="Life A, age"]', { state: 'attached', timeout: 15000 });
    const back = await page.locator('button[aria-label]').evaluateAll((bs, label) => bs.filter((b) => b.getAttribute('aria-label').includes(label)).length, target.title);
    if (back) throw new Error('the skipped event reappeared after a reload');
    console.log(`${name.padEnd(9)} ok: skipped, stored and still gone after reload`);
  } catch (err) {
    failed = true;
    console.log(`${name.padEnd(9)} FAILED: ${err.message.split('\n')[0]}`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-failure.png` }).catch(() => {});
  }
  await ctx.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
