// Usage: node test/visual/check.mjs <out dir> [job...]. Needs Playwright with Chromium.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '.', ...only] = process.argv.slice(2);
const photo = process.env.PHOTO && `data:image/jpeg;base64,${readFileSync(process.env.PHOTO).toString('base64')}`;
const jobs = {
  sunset: ['scene', {}, 9, 1 / 20], lagoon: ['scene', { palette: 1 }, 9, 1 / 20],
  neon: ['scene', { palette: 2, visible: 0.7 }, 9, 1 / 20],
  still: ['scene', {}, 9, 1 / 20, 'still'], silent: ['scene', {}, 9, 1 / 20, 'silent'], nocamera: ['scene', {}, 9, 1 / 20, 'nocamera'],
  acapella: ['scene', {}, 6, 1 / 20, 'full', null, { 'deck1-drums': 0, 'deck1-inst': 0 }],
  drums: ['scene', {}, 6, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-inst': 0 }],
  inst: ['scene', {}, 6, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-drums': 0 }],
  mashup: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch2-fader': 1, 'deck1-drums': 0, 'deck1-inst': 0, 'deck2-vocal': 0 }],
  nobass: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch1-low': 0 }],
  nomid: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch1-mid': 0 }],
  nohigh: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch1-high': 0 }],
  lowpass: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch1-color': 0 }],
  highpass: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch1-color': 1 }],
  silentchannel: ['scene', {}, 6, 1 / 20, 'full', null, { 'ch2-fader': 0, 'ch2-low': 0, 'ch2-color': 0, 'deck2-inst': 0 }],
  fire: ['scene', { effect: 'fire' }, 5, 1 / 20], fireblue: ['scene', { effect: 'fire', 'fire-palette': 1, visible: 0.7 }, 5, 1 / 20],
  firestill: ['scene', { effect: 'fire' }, 5, 1 / 20, 'still'], firenocamera: ['scene', { effect: 'fire' }, 5, 1 / 20, 'nocamera'],
  firedrums: ['scene', { effect: 'fire' }, 5, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-inst': 0 }],
  fireacapella: ['scene', { effect: 'fire' }, 5, 1 / 20, 'full', null, { 'deck1-drums': 0, 'deck1-inst': 0 }],
  grid: ['scene', { effect: 'grid' }, 5, 1 / 20], grid4: ['scene', { effect: 'grid', 'grid-layout': 3, palette: 2 }, 5, 1 / 20],
  grid1: ['scene', { effect: 'grid', 'grid-layout': 0, palette: 1 }, 5, 1 / 20], gridnocamera: ['scene', { effect: 'grid' }, 5, 1 / 20, 'nocamera'],
  griddrums: ['scene', { effect: 'grid' }, 5, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-inst': 0 }],
  gridacapella: ['scene', { effect: 'grid' }, 5, 1 / 20, 'full', null, { 'deck1-drums': 0, 'deck1-inst': 0 }],
  trails: ['scene', { effect: 'trails' }, 5, 1 / 20], trailsneon: ['scene', { effect: 'trails', palette: 2, 'trail-step': 0, 'trail-blur': 0.9, 'trail-drift': 1 }, 5, 1 / 20],
  trailsdrums: ['scene', { effect: 'trails' }, 5, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-inst': 0 }],
  trailsacapella: ['scene', { effect: 'trails' }, 5, 1 / 20, 'full', null, { 'deck1-drums': 0, 'deck1-inst': 0 }],
  gods: ['scene', { effect: 'gods' }, 4, 1 / 20], godsone: ['scene', { effect: 'gods', 'god-count': 1, 'god-palette': 1, 'god-size': 1.2 }, 4, 1 / 20],
  godsuv: ['scene', { effect: 'gods', 'god-count': 2, 'god-palette': 2, 'god-trip': 1 }, 4, 1 / 20],
  godsdrums: ['scene', { effect: 'gods' }, 4, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-inst': 0 }],
  godsinst: ['scene', { effect: 'gods' }, 4, 1 / 20, 'full', null, { 'deck1-vocal': 0, 'deck1-drums': 0 }],
  fxreverb: ['scene', { effect: 'trails', fx: 0 }, 5, 1 / 20], fxecho: ['scene', { effect: 'fire', fx: 1 }, 5, 1 / 20], fxtrans: ['scene', { effect: 'gods', fx: 2 }, 4, 1 / 20],
  fxtransfast: ['scene', { effect: 'gods', fx: 2, fxvalue: 2 }, 5, 1 / 60], fxphaser: ['scene', { fx: 3 }, 5, 1 / 20], fxflanger: ['scene', { effect: 'grid', fx: 4, fxvalue: 3 }, 5, 1 / 20],
  fxvocal: ['scene', { fx: 1, fxparts: 'drums' }, 5, 1 / 20], build: ['scene', { tension: 1 }, 5, 1 / 20], drop: ['scene', { effect: 'gods', drop: 0.35 }, 4, 1 / 20],
  whisper: ['scene', {}, 4, 1 / 20, 'full', { db: -44 }], speech: ['scene', {}, 4, 1 / 20, 'full', { db: -26 }], shout: ['scene', {}, 4, 1 / 20, 'full', { db: -6 }],
  mirror: ['scene', {}, 4, 1 / 20, 'full', { db: -14, variant: 'mirror' }], circle: ['scene', {}, 4, 1 / 20, 'full', { db: -14, variant: 'circle' }],
  // These need PHOTO=<picture of a person>.
  me1: ['scene', { effect: 'trails', style: 1, visible: 0.6 }, 4, 1 / 20, 'photo'], me2: ['scene', { effect: 'trails', style: 2, visible: 0.6 }, 4, 1 / 20, 'photo'],
  me3: ['scene', { effect: 'trails', style: 3, visible: 0.6 }, 4, 1 / 20, 'photo'], me4: ['scene', { effect: 'trails', style: 4, visible: 0.6 }, 4, 1 / 20, 'photo'],
  me5: ['scene', { effect: 'trails', style: 5, visible: 0.6 }, 4, 1 / 20, 'photo'], me6: ['scene', { effect: 'trails', style: 6, visible: 0.6 }, 4, 1 / 20, 'photo'],
  mefluid: ['scene', { effect: 'fluid', style: 1, visible: 0.6 }, 4, 1 / 20, 'photo'], mefire: ['scene', { effect: 'fire', style: 1, visible: 0.6 }, 4, 1 / 20, 'photo'],
  megrid: ['scene', { effect: 'grid', style: 1, visible: 0.6 }, 4, 1 / 20, 'photo'],
  strobe3: ['strobe', 3, 'full'], strobe5: ['strobe', 5, 'full'], strobe12: ['strobe', 12, 'full'],
  corner: ['strobe', 8, 'corner'], red: ['strobe', 5, 'red'],
};
const server = await createServer({ configFile: false, root: new URL('../..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } });
await server.listen();
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] });
let bad = 0;
await Promise.all(Object.entries(jobs).filter(([n]) => !only.length || only.includes(n)).map(async ([name, [fn, ...args]]) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { bad++; console.log(name, 'ERROR', e.message); });
  await page.goto(`http://localhost:${server.httpServer.address().port}/test/visual/index.html`);
  await page.waitForFunction('window.ready');
  if (photo) await page.evaluate((p) => { window.photo = p; }, photo);
  const r = await page.evaluate(([f, a]) => window[f](...a), [fn, args]);
  console.log(name, JSON.stringify(r));
  if (r.flashes > 3 || r.error) { bad++; console.log(name, 'FAILED'); }
  if (fn === 'scene') await page.screenshot({ path: `${out}/${name}.png` });
}));
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
