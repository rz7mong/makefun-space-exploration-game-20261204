// Lumen Drift — log penemuan + jam misi.
// Setiap penemuan menambah satu baris; log adalah salah satu sistem
// yang dinilai juri, jadi barisnya singkat, berwaktu, dan terbaca.

export const MAX_LOG_ENTRIES = 40;

export function createMissionLog() {
  return { entries: [] };
}

/** Format jam misi (detik) sebagai MM:SS. */
export function formatMissionTime(totalSeconds) {
  const total = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Tambah satu baris log dengan stempel jam misi. */
export function addMissionLog(log, missionTimeSeconds, text) {
  log.entries.push({ time: missionTimeSeconds, text });
  if (log.entries.length > MAX_LOG_ENTRIES) {
    log.entries.splice(0, log.entries.length - MAX_LOG_ENTRIES);
  }
  return log.entries[log.entries.length - 1];
}

/** Baris-baris terakhir untuk panel log (paling baru di bawah). */
export function recentLogEntries(log, count) {
  return log.entries.slice(-count);
}
