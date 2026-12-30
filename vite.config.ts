import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file: opens by double click, no server, no internet.
export default defineConfig({ plugins: [viteSingleFile()] });
