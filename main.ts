// Ember Clash — the hand-in program (Node 22, standard library only).
//
// What it hands in is this directory's game/ folder: plain static files a
// desktop browser loads offline — game/index.html and its ES modules, no
// library, no network request. The program stages those files plus the
// screenshots/ folder into the output directory, then writes dossier.json
// there: the summary the judge reads, built with the vendored make.fun
// library (vendor/makefun-game.ts).
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Copy the playable game and its screenshots into the output directory. */
function stageEntryFiles(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(sourceDir, 'game'), join(targetDir, 'game'), { recursive: true });
  mkdirSync(join(targetDir, 'screenshots'), { recursive: true });
  if (existsSync(join(sourceDir, 'screenshots'))) {
    cpSync(join(sourceDir, 'screenshots'), join(targetDir, 'screenshots'), { recursive: true });
  }
}

stageEntryFiles(here, out);

// The scorer's own limits: only text_max_bytes shapes the dossier's bytes;
// the rest refuse an entry the scorer would refuse — more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files
// in all; or a path under game/ longer than 1000 bytes.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Build the dossier for the staged output and write it as dossier.json. */
function writeDossier(targetDir: string, limits: DossierCaps): boolean {
  try {
    writeFileSync(join(targetDir, 'dossier.json'), buildDossier(targetDir, limits));
    return true;
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal. The grader keeps a run's output,
    // so a local run is where this message is read, before submitting.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    return false;
  }
}

if (!writeDossier(out, dossierCaps)) process.exitCode = 1;
