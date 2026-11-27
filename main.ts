// Sky Ring Rally — the hand-in program for the make.fun best-flight-game bounty.
//
// Running this file stages the entry for grading, in three moves:
//   - the playable game under game/ and its screenshots under screenshots/
//     are copied out of this repository into the output folder;
//   - the vendored make.fun library then inspects that folder and writes
//     dossier.json into it, the summary the judge reads.
// The output folder is /output inside the grader. Anywhere else, point
// MAKEFUN_OUTPUT_DIR at a scratch folder instead, for instance:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game is static files only — game/index.html and its modules, with
// three.js vendored under game/vendor/ — so it opens in a desktop browser
// with no build step and no network request. To play it locally, serve
// game/ with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// This file's own directory: the repository root, where game/ lives.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
// The folder the entry is staged in.
const stageDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the game first, then the screenshots. The screenshots folder is
// created whether or not any shots are present, so the layout stays the same.
mkdirSync(stageDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(stageDir, 'game'), { recursive: true });
const shotDir = join(stageDir, 'screenshots');
mkdirSync(shotDir, { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), shotDir, { recursive: true });
}

// Ask the library to describe the staged entry, using the caps from the
// bounty's gate. Only the text budget shapes the bytes; the other caps
// refuse an entry the scorer would refuse — more than 4 screenshots, one
// over 256 KiB, more than 993 files or 48 MiB under game/, or a game path
// over 1000 bytes (game/ shares the grader's 1000-entry output cap with
// screenshots/ and dossier.json).
writeFileSync(
  join(stageDir, 'dossier.json'),
  buildDossier(stageDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
