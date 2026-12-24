/**
 * End-to-end check: the cause-and-effect graph by keyboard and as exposed to
 * assistive technology, on desktop and an iPhone 13 viewport (issue #27), where
 * it must also fit without sideways scrolling (issue #29).
 * Screenshots go to E2E_SCREENSHOTS if it is set.
 *   node scripts/e2e-graph-keyboard.mjs
 */
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.log('Playwright is not installed: skipping end-to-end check.');
  process.exit(process.env.REQUIRE_BROWSERS ? 1 : 0);
}

const STORAGE_KEY = 'parallel-life/v3';
const state = { settings: { masterSeed: 'E2E-GRAPH' }, decisions: { A: { '*': 'auto' }, B: { '*': 'auto' } }, progressAge: 80, speed: 'normal' };
const shots = process.env.E2E_SCREENSHOTS;
const check = (ok, message) => {
  if (!ok) throw new Error(message);
};

const server = await createServer({ logLevel: 'silent', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await playwright.chromium.launch();
let failed = false;

for (const [name, options] of [
  ['desktop', { viewport: { width: 1280, height: 800 } }],
  ['iphone-13', playwright.devices['iPhone 13']],
]) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, [STORAGE_KEY, JSON.stringify(state)]);
  const page = await ctx.newPage();
  const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  /** The focused node lies inside both the graph's scroller and the window. */
  const focusVisible = () =>
    page.evaluate(() => {
      const n = document.activeElement.querySelector('circle').getBoundingClientRect();
      const s = document.activeElement.closest('svg').parentElement.getBoundingClientRect();
      return n.left >= s.left && n.right <= s.right && n.top >= 0 && n.bottom <= innerHeight;
    });
  /** On a phone: nothing cut off, nothing to scroll sideways, and rows big enough to touch. */
  const checkFit = async (graph) => {
    if (name === 'desktop') return;
    const fit = await graph.evaluate((svg) => {
      const frame = svg.parentElement.getBoundingClientRect();
      const nodes = [...svg.querySelectorAll('g[aria-label]')];
      return {
        scrolls: svg.parentElement.scrollWidth > svg.parentElement.clientWidth,
        overflow: nodes.filter((n) => n.querySelector('text').getBoundingClientRect().right > frame.right).length,
        short: nodes.filter((n) => n.getBoundingClientRect().height < 44).length,
        cut: nodes.filter((n) => n.querySelector('text').textContent.includes('…')).length,
      };
    });
    check(!fit.scrolls && !fit.overflow && !fit.short && !fit.cut, `the graph does not fit: ${JSON.stringify(fit)}`);
  };
  try {
    // The retrospective: read-only graphs.
    await page.goto(`${base}#retrospective`);
    const graph = page.getByRole('group', { name: 'What shaped Life A' });
    await graph.waitFor({ timeout: 15000 });
    await checkFit(graph);
    if (shots) await graph.screenshot({ path: `${shots}/graph-${name}-whole.png` });
    const nodes = graph.getByRole('img');
    const count = await nodes.count();
    check(count > 3, `expected several nodes exposed to assistive technology, got ${count}`);
    check((await graph.getByRole('button').count()) === 0, 'read-only nodes are announced as buttons');
    check((await graph.locator('[tabindex="0"]').count()) === 1, 'the graph is not a single tab stop');
    await graph.locator('[tabindex="0"]').focus();
    await page.keyboard.press('End');
    await page.waitForTimeout(600);
    check((await active()) === (await nodes.last().getAttribute('aria-label')), 'End does not reach the last node');
    check(await focusVisible(), 'the focused node is not scrolled into view');
    if (shots) await page.screenshot({ path: `${shots}/graph-${name}-retrospective.png` });
    await page.keyboard.press('Home');
    check((await active()) === (await nodes.first().getAttribute('aria-label')), 'Home does not reach the first node');

    // The explorer: selecting an event from its graph.
    await page.goto(`${base}#simulation`);
    const chain = page.getByRole('group', { name: /^Recorded causes and consequences of/ });
    const markers = page.locator('button[aria-label^="Life A, age"]');
    await markers.first().waitFor({ state: 'attached', timeout: 15000 });
    for (let i = 0, n = await markers.count(); i < n && !(await chain.count()); i++) await markers.nth(i).dispatchEvent('click');
    await chain.waitFor({ timeout: 5000 });
    await checkFit(chain);
    const title = await chain.getAttribute('aria-label');
    const stop = chain.locator('[tabindex="0"]');
    check((await stop.getAttribute('aria-current')) === 'true', 'Tab does not land on the selected event');
    await stop.focus();
    const start = await active();
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown']) {
      await page.keyboard.press(key);
      if ((await active()) !== start) break;
    }
    const target = await active();
    check(target && target !== start, 'arrow keys do not move between nodes');
    check((await chain.getAttribute('aria-label')) === title, 'arrow keys in the graph also moved the timeline');
    await page.waitForTimeout(600);
    if (shots) await page.screenshot({ path: `${shots}/graph-${name}-focus.png` });
    await page.keyboard.press('Space');
    await page.waitForFunction((t) => document.querySelector('svg[role="group"]')?.getAttribute('aria-label') !== t, title, { timeout: 5000 });
    const now = await active();
    check(now.split('. ')[0] === target.split('. ')[0], `focus was lost after selecting (now "${now}")`);

    // The same graph as a list.
    const list = page.locator('details', { hasText: 'Read as a list' });
    await list.locator('summary').click();
    check((await list.locator('ol > li').count()) === (await chain.getByRole('button').count()), 'the list and the graph differ');
    await page.waitForTimeout(300);
    if (shots) await list.screenshot({ path: `${shots}/graph-${name}-list.png` });
    console.log(`${name.padEnd(9)} ok: graph works by keyboard, is exposed, and is listed`);
  } catch (err) {
    failed = true;
    console.log(`${name.padEnd(9)} FAILED: ${err.message.split('\n')[0]}`);
    if (shots) await page.screenshot({ path: `${shots}/graph-${name}-failure.png` }).catch(() => {});
  }
  await ctx.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
