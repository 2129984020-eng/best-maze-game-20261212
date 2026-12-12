// Hand-in builder for the make.fun "best maze game" bounty.
// Copies game/ and screenshots/ beside this file into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json there.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

try {
  mkdirSync(outDir, { recursive: true });
  // Clear any stale hand-in first, so files removed from game/ or
  // screenshots/ never linger in the output and change the dossier.
  for (const stale of ['game', 'screenshots']) {
    const stalePath = join(outDir, stale);
    if (existsSync(stalePath)) rmSync(stalePath, { recursive: true, force: true });
  }
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  console.error(`main.ts: ${(err as Error).message}`);
  process.exit(1);
}
