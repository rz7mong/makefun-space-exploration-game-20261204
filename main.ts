// main.ts — Lumen Drift hand-in program (Node 22 standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output) and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. The dossier is byte-identical
// to what the scorer rebuilds: it is never written by hand.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

interface DossierRefusal {
  limit: string | undefined;
  message: string;
}

/**
 * dossierRefusals tries to build the dossier for `dir` and returns every
 * reason buildDossier refused it — an empty list means the entry is clean.
 * A DossierError is a refusal (a cap, a missing game/, bad screenshots);
 * any other error is a real bug and is rethrown.
 */
function dossierRefusals(dir: string): DossierRefusal[] {
  try {
    buildDossier(dir, CAPS);
    return [];
  } catch (err) {
    if (err instanceof DossierError) {
      const limit = (err as { limit?: string }).limit;
      return [{ limit, message: err.message }];
    }
    throw err;
  }
}

/** refusalReport renders the refusals as one human-readable block. */
function refusalReport(refusals: DossierRefusal[]): string {
  const lines = ['dossier refused:'];
  for (const refusal of refusals) {
    const where = refusal.limit ? ` [${refusal.limit}]` : '';
    lines.push(`  -${where} ${refusal.message}`);
  }
  lines.push('Fix the files above and run main.ts again.');
  return lines.join('\n');
}

/** copyEntryDir copies one directory tree (game/ or screenshots/) verbatim. */
function copyEntryDir(repoRoot: string, outDir: string, name: string): void {
  const src = join(repoRoot, name);
  if (!existsSync(src)) {
    throw new Error(`main.ts: ${name}/ is missing from the repository`);
  }
  cpSync(src, join(outDir, name), { recursive: true });
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR
    ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
    : '/output';

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyEntryDir(repoRoot, outDir, 'game');
  copyEntryDir(repoRoot, outDir, 'screenshots');

  const refusals = dossierRefusals(outDir);
  if (refusals.length > 0) {
    console.error(refusalReport(refusals));
    process.exitCode = 1;
    return;
  }

  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, CAPS));
  console.log(`wrote ${join(outDir, 'dossier.json')} (no refusals)`);
}

main();
