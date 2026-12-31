import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Every page is one self-contained HTML file: opens by double click, no server, no internet.
// One page per run, because a single file cannot share code with another one.
export default defineConfig(({ mode }) => ({
  plugins: [viteSingleFile()],
  build: { emptyOutDir: false, rollupOptions: { input: mode === 'hardware' ? 'test-sprzetu.html' : 'index.html' } },
}));
