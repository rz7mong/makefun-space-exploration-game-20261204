// Lumen Drift — program penyerahan (hand-in) make.fun.
// Menyalin game/ + screenshots/ dari repo ke direktori output,
// lalu menulis /output/dossier.json dengan buildDossier dari
// vendor/makefun-game.ts (dossier.json TIDAK PERNAH ditulis manual).
// Node 22 stdlib saja. Jalankan:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_DIR = resolve(dirname(fileURLToPath(import.meta.url)));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countEntries(dir) {
  let count = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    count += 1;
    if (statSync(path).isDirectory()) count += countEntries(path);
  }
  return count;
}

function copyTree(sourceDir, targetDir) {
  if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
    throw new Error(`Lumen Drift: ${sourceDir} tidak ditemukan atau bukan direktori`);
  }
  mkdirSync(targetDir, { recursive: true });
  for (const name of readdirSync(sourceDir)) {
    const sourcePath = join(sourceDir, name);
    const targetPath = join(targetDir, name);
    const stat = lstatSync(sourcePath);
    if (stat.isSymbolicLink()) {
      throw new Error(`Lumen Drift: menolak symlink ${sourcePath}`);
    }
    if (stat.isDirectory()) {
      copyTree(sourcePath, targetPath);
    } else if (stat.isFile()) {
      cpSync(sourcePath, targetPath);
    } else {
      throw new Error(`Lumen Drift: menolak file khusus ${sourcePath}`);
    }
  }
}

// Bersihkan isi output lama — HANYA isinya, bukan direktori outputnya sendiri:
// di grader /output adalah mount point milik root, jadi rmSync('/output')
// gagal EACCES dan run exit 1 (/output selalu mulai kosong, jadi ini
// cukup menghapus entri lama bila ada). Jangan pernah rmSync OUTPUT_DIR.
mkdirSync(OUTPUT_DIR, { recursive: true });
for (const name of readdirSync(OUTPUT_DIR)) {
  rmSync(join(OUTPUT_DIR, name), { recursive: true, force: true });
}
copyTree(join(REPO_DIR, 'game'), join(OUTPUT_DIR, 'game'));
copyTree(join(REPO_DIR, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

// Dossier ditulis oleh buildDossier — byte-identik dengan yang ditulis scorer.
const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);

const gameEntries = countEntries(join(OUTPUT_DIR, 'game'));
const screenshotNames = readdirSync(join(OUTPUT_DIR, 'screenshots'));
console.log(`Lumen Drift: output ditulis ke ${OUTPUT_DIR}`);
console.log(`  game/: ${gameEntries} entri`);
console.log(`  screenshots/: ${screenshotNames.join(', ')}`);
console.log(`  dossier.json: ${dossierBytes.length} byte`);
