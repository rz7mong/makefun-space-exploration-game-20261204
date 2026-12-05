// log.js — discovery + event log for Lumen Drift.
// Panel kanan, font monospace, setiap baris membungkus utuh (tidak terpotong).
// Satu baris = satu penemuan: "LOG 14:02 — Derelict 'Vostok-9': +40 kredit, +Ion Drive".

export const LOG_MAX_ENTRIES = 40;

export class DiscoveryLog {
  constructor(listElement) {
    this.listElement = listElement;
    this.entries = [];
  }

  /** Mission clock string: game starts at 14:00, one real second = one mission minute. */
  static missionTime(missionSeconds) {
    const totalMinutes = 14 * 60 + Math.floor(missionSeconds);
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /**
   * addLog appends one entry. kind: 'discovery' | 'relic' | 'event' | 'danger' | 'info'.
   * Long lines wrap inside the panel (CSS word-wrap) — never clipped.
   */
  addLog(text, kind, missionSeconds) {
    const time = DiscoveryLog.missionTime(missionSeconds ?? 0);
    const entry = { time, text, kind: kind || 'info' };
    this.entries.push(entry);
    if (this.entries.length > LOG_MAX_ENTRIES) this.entries.shift();
    this.renderEntry(entry);
    return entry;
  }

  renderEntry(entry) {
    if (!this.listElement) return;
    const div = document.createElement('div');
    div.className = `log-entry log-${entry.kind}`;
    const timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    timeSpan.textContent = `LOG ${entry.time} — `;
    const textSpan = document.createElement('span');
    textSpan.className = 'log-text';
    textSpan.textContent = entry.text;
    div.append(timeSpan, textSpan);
    this.listElement.appendChild(div);
    while (this.listElement.children.length > LOG_MAX_ENTRIES) {
      this.listElement.removeChild(this.listElement.firstChild);
    }
    this.listElement.scrollTop = this.listElement.scrollHeight;
  }

  clear() {
    this.entries = [];
    if (this.listElement) this.listElement.innerHTML = '';
  }

  get count() {
    return this.entries.length;
  }
}
