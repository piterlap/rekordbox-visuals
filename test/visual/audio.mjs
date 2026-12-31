// Usage: node test/visual/audio.mjs [seconds]. Needs Playwright with Chromium.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const seconds = Number(process.argv[2] ?? 50);
const server = await createServer({ configFile: false, root: new URL('../..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } });
await server.listen();
await Promise.all([118, 124, 132].map(async (bpm) => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); // one each: hidden pages are slowed down
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.goto(`http://localhost:${server.httpServer.address().port}/test/visual/audio.html`);
  await page.waitForFunction('window.ready');
  console.log(JSON.stringify(await page.evaluate(([b, s]) => window.listen(b, s), [bpm, seconds])));
  await browser.close();
}));
await server.close();
process.exit(0);
