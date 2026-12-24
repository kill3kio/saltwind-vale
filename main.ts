// Saltwind Vale entry program (Node standard library only, no build step).
//
// The game itself is the static site under game/ — plain HTML, CSS and ES
// modules that a desktop browser plays offline. This program hands it in:
// it refreshes game/ and screenshots/ inside the output directory and
// writes dossier.json there with the vendored make.fun library, so the
// summary the judge reads always matches the files beside it.
//
// Locally, MAKEFUN_OUTPUT_DIR stands in for the grader's /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean slate for the parts this program owns, so a second
// run produces byte-identical output instead of layering over stale files.
mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(out, part), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The same caps the scorer applies: a 160 KiB dossier text budget, at most
// four screenshots of 256 KiB each, and room left for dossier.json itself
// under the output entry cap. Passing them here means a local run refuses
// exactly what the grader would refuse, with the reason on stderr.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Saltwind Vale: game/, screenshots/ and dossier.json written to', out);
} catch (err) {
  console.error('Saltwind Vale: dossier refused:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
