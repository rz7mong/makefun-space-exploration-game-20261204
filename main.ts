/**
 * main.ts — Program penyerahan entry "Lumen Drift" (Node 22, stdlib saja).
 *
 * Menyalin game/ dan screenshots/ dari repositori ini ke direktori output
 * (env MAKEFUN_OUTPUT_DIR, atau /output di grader) lalu menulis
 * /output/dossier.json memakai buildDossier dari vendor/makefun-game.ts.
 *
 * Tahap 1: screenshots/ masih kosong, jadi buildDossier belum bisa menulis
 * dossier (ia menolak screenshots kosong). Program tetap jalan tanpa crash:
 * ia menyalin game/ + screenshots/ lalu memberi peringatan jelas bahwa
 * dossier dilewati sampai screenshot final ditambahkan di tahap 3.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/** Menghitung jumlah file gambar di sebuah direktori (bukan dotfile). */
function countScreenshotImages(screenshotsDir: string): number {
  if (!existsSync(screenshotsDir)) return 0;
  return readdirSync(screenshotsDir, { withFileTypes: true }).filter(
    (entry) => entry.isFile() && !entry.name.startsWith('.'),
  ).length;
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const screenshotsDir = join(REPO_ROOT, 'screenshots');

  if (!existsSync(gameDir)) {
    throw new Error(`main.ts: game/ tidak ditemukan di ${REPO_ROOT}`);
  }

  // Bersihkan output lama supaya hasil deterministik dan tidak ada file basi.
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  mkdirSync(OUTPUT_DIR, { recursive: true });

  cpSync(gameDir, join(OUTPUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(OUTPUT_DIR, 'screenshots'), { recursive: true });
  }

  const screenshotCount = countScreenshotImages(join(OUTPUT_DIR, 'screenshots'));
  if (screenshotCount === 0) {
    console.warn(
      'main.ts: screenshots/ masih kosong — dossier.json dilewati ' +
        '(tahap 1: screenshot final dikerjakan tahap 3). ' +
        'game/ sudah disalin ke output.',
    );
    return;
  }

  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
    console.log(
      `main.ts: dossier.json ditulis (${dossierBytes.length} byte, ${screenshotCount} screenshot).`,
    );
  } catch (error) {
    if (error instanceof DossierError) {
      throw new Error(`main.ts: buildDossier gagal: ${error.message}`);
    }
    throw error;
  }
}

main();
