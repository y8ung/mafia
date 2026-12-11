// scripts/copy-roster.mjs
// Copies data/roster.json -> public/roster.json before every build,
// so GitHub Pages can serve a static snapshot when the Render API is down.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const src = resolve(root, 'data', 'roster.json');
const destDir = resolve(root, 'public');
const dest = resolve(destDir, 'roster.json');

try {
  if (!existsSync(src)) {
    console.warn('[copy-roster] data/roster.json not found, skipping.');
    process.exit(0);
  }
  if (!existsSync(destDir)) {
    mkdirSync(destDir, { recursive: true });
  }
  copyFileSync(src, dest);
  console.log('[copy-roster] Copied data/roster.json -> public/roster.json');
} catch (err) {
  console.warn('[copy-roster] Failed:', err?.message ?? err);
  // Non-fatal — do not block the build
  process.exit(0);
}
