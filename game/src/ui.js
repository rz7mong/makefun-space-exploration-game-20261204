// Lumen Drift — antarmuka DOM: layar title/win/lose/pause, HUD,
// panel log penemuan, kompas relik, info scan, dan prompt konteks.
// Layout diperbaiki Tahap 3: minimap + panel log selalu utuh di 1280x720.

import { formatMissionTime } from './log.js';

const LOG_PANEL_MAX_LINES = 7;

export function createUi() {
  const elements = {
    hud: document.getElementById('hud'),
    fuelFill: document.getElementById('fuel-fill'),
    fuelText: document.getElementById('fuel-text'),
    hullFill: document.getElementById('hull-fill'),
    hullText: document.getElementById('hull-text'),
    relicText: document.getElementById('relic-text'),
    creditText: document.getElementById('credit-text'),
    clockText: document.getElementById('clock-text'),
    ionDriveBadge: document.getElementById('ion-drive-badge'),
    logList: document.getElementById('log-list'),
    compassArrow: document.getElementById('compass-arrow'),
    compassText: document.getElementById('compass-text'),
    scanInfo: document.getElementById('scan-info'),
    prompt: document.getElementById('prompt'),
    screenTitle: document.getElementById('screen-title'),
    screenWin: document.getElementById('screen-win'),
    screenLose: document.getElementById('screen-lose'),
    screenPause: document.getElementById('screen-pause'),
    winStats: document.getElementById('win-stats'),
    loseTitle: document.getElementById('lose-title'),
    loseStats: document.getElementById('lose-stats'),
    buttonStart: document.getElementById('button-start'),
    buttonRestartWin: document.getElementById('button-restart-win'),
    buttonRestartLose: document.getElementById('button-restart-lose'),
    buttonResume: document.getElementById('button-resume'),
    buttonRestartPause: document.getElementById('button-restart-pause'),
  };

  const ui = {
    elements,
    lastLogCount: 0,

    /** Sembunyikan semua layar overlay. */
    hideAllScreens() {
      for (const key of ['screenTitle', 'screenWin', 'screenLose', 'screenPause']) {
        elements[key].classList.add('hidden');
      }
    },

    showTitleScreen() {
      this.hideAllScreens();
      elements.screenTitle.classList.remove('hidden');
      this.setHudVisible(false);
    },

    showWinScreen(stats) {
      this.hideAllScreens();
      elements.winStats.innerHTML =
        `Waktu misi: <b>${formatMissionTime(stats.missionTimeSeconds)}</b><br>` +
        `Relik: <b>6 / 6</b> &nbsp;·&nbsp; Kredit: <b>${stats.credits}</b><br>` +
        `Penemuan dicatat: <b>${stats.discoveries}</b> &nbsp;·&nbsp; Hull tersisa: <b>${Math.round(stats.hull)}%</b>`;
      elements.screenWin.classList.remove('hidden');
      this.setHudVisible(false);
    },

    showLoseScreen(reason, stats) {
      this.hideAllScreens();
      elements.loseTitle.textContent =
        reason === 'stranded'
          ? 'TERDAMPAR — FUEL HABIS'
          : 'KESTREL HANCUR';
      elements.loseStats.innerHTML =
        (reason === 'stranded'
          ? 'Bahan bakar habis jauh dari stasiun. Kestrel melayang tanpa daya di gelap sektor Lumen.'
          : 'Lambung Kestrel hancur berkeping-keping di sabuk asteroid.') +
        `<br>Waktu misi: <b>${formatMissionTime(stats.missionTimeSeconds)}</b>` +
        ` &nbsp;·&nbsp; Relik: <b>${stats.relicsCollected} / 6</b>` +
        ` &nbsp;·&nbsp; Kredit: <b>${stats.credits}</b>`;
      elements.screenLose.classList.remove('hidden');
      this.setHudVisible(false);
    },

    showPauseScreen() {
      this.hideAllScreens();
      elements.screenPause.classList.remove('hidden');
    },

    setHudVisible(visible) {
      elements.hud.classList.toggle('hidden', !visible);
      document.getElementById('log-panel').classList.toggle('hidden', !visible);
      document.getElementById('minimap-wrap').classList.toggle('hidden', !visible);
      document.getElementById('compass').classList.toggle('hidden', !visible);
      document.getElementById('scan-info').classList.toggle('hidden', !visible);
      document.getElementById('prompt').classList.toggle('hidden', !visible);
    },

    /** Perbarui angka + bar HUD dari keadaan game. */
    updateHud(stats) {
      elements.fuelFill.style.width = `${Math.max(0, Math.min(100, stats.fuel))}%`;
      elements.fuelText.textContent = `${Math.round(stats.fuel)}%`;
      elements.fuelFill.classList.toggle('low', stats.fuel < 20);
      elements.hullFill.style.width = `${Math.max(0, Math.min(100, stats.hull))}%`;
      elements.hullText.textContent = `${Math.round(stats.hull)}%`;
      elements.hullFill.classList.toggle('low', stats.hull < 25);
      elements.relicText.textContent = `${stats.relicsCollected} / 6`;
      elements.creditText.textContent = `${stats.credits}`;
      elements.clockText.textContent = formatMissionTime(stats.missionTimeSeconds);
      elements.ionDriveBadge.classList.toggle('hidden', !stats.ionDrive);
      // Kompas ke relik terdekat yang belum dikumpulkan.
      if (stats.nearestRelic) {
        elements.compassArrow.style.transform = `rotate(${stats.nearestRelic.angleDegrees}deg)`;
        elements.compassText.textContent =
          `${stats.nearestRelic.name} · ${stats.nearestRelic.distance} u`;
      } else {
        elements.compassText.textContent = 'Semua relik ditemukan';
      }
    },

    /** Gambar ulang panel log dari entri terbaru (word-wrap oleh CSS).
     * Baris tertua dibuang sampai seluruh isi muat di dalam panel —
     * tidak ada baris yang terpotong di tepi bawah. */
    renderLog(log) {
      const entries = log.entries.slice(-LOG_PANEL_MAX_LINES);
      elements.logList.innerHTML = '';
      for (const entry of entries) {
        const line = document.createElement('div');
        line.className = 'log-line';
        line.textContent = `LOG ${formatMissionTime(entry.time)} — ${entry.text}`;
        elements.logList.appendChild(line);
      }
      while (
        elements.logList.scrollHeight > elements.logList.clientHeight &&
        elements.logList.firstChild
      ) {
        elements.logList.removeChild(elements.logList.firstChild);
      }
      this.lastLogCount = log.entries.length;
    },

    /** Info scan di bawah kursor mouse (nama + jarak), atau sembunyikan. */
    setScanInfo(scanTarget) {
      if (!scanTarget) {
        elements.scanInfo.classList.add('hidden');
        return;
      }
      elements.scanInfo.classList.remove('hidden');
      elements.scanInfo.innerHTML =
        `<b>${scanTarget.kind.toUpperCase()} — ${scanTarget.name}</b><br>` +
        `${scanTarget.detail} · jarak ${scanTarget.distance} u`;
    },

    /** Prompt konteks di tengah bawah (dock / salvage / peringatan). */
    setPrompt(text) {
      if (!text) {
        elements.prompt.classList.add('hidden');
        return;
      }
      elements.prompt.classList.remove('hidden');
      elements.prompt.textContent = text;
    },

    /** Pasang handler tombol layar (klik + suara klik). */
    bindButtons(handlers, audio) {
      const click = (handler) => () => {
        audio.resume();
        audio.playClick();
        handler();
      };
      elements.buttonStart.addEventListener('click', click(handlers.onStart));
      elements.buttonRestartWin.addEventListener('click', click(handlers.onRestart));
      elements.buttonRestartLose.addEventListener('click', click(handlers.onRestart));
      elements.buttonResume.addEventListener('click', click(handlers.onResume));
      elements.buttonRestartPause.addEventListener('click', click(handlers.onRestart));
    },
  };
  return ui;
}
