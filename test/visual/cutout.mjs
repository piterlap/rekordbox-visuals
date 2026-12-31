// Usage: node test/visual/cutout.mjs <photo of a person> <out.png>. Run "npm run pages" first. Needs Playwright with Chromium.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const [photo, out] = process.argv.slice(2);
const server = await createServer({ configFile: false, root: new URL('../..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } });
await server.listen();
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`http://localhost:${server.httpServer.address().port}/test/visual/cutout.html`);
await page.waitForFunction('window.ready');
console.log(JSON.stringify(await page.evaluate((u) => window.cut(u, true), `data:image/jpeg;base64,${readFileSync(photo).toString('base64')}`)));
await page.screenshot({ path: out });
await browser.close();
await server.close();
process.exit(0);
