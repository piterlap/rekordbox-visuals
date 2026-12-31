// Puts the person finder next to the page. Usage: node cutout/copy.mjs <folder>...
import { copyFileSync, mkdirSync } from 'node:fs';
const lib = 'node_modules/@mediapipe/tasks-vision';
for (const folder of process.argv.slice(2)) {
  mkdirSync(`${folder}/cutout`, { recursive: true });
  for (const f of ['cutout/worker.js', 'cutout/person.tflite', 'cutout/LICENSE.txt', `${lib}/vision_bundle.cjs`, `${lib}/wasm/vision_wasm_internal.js`, `${lib}/wasm/vision_wasm_internal.wasm`])
    copyFileSync(f, `${folder}/cutout/${f.split('/').pop()}`);
}
