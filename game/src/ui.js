// ui.js — title / win / lose / pause screens, HUD updates, restart buttons.
// All screens are DOM overlays on top of the canvas; the game stays visible
// behind the translucent panels.

export class GameUI {
  constructor(doc) {
    this.doc = doc;
    this.el = {
      title: doc.getElementById('screen-title'),
      win: doc.getElementById('screen-win'),
      lose: doc.getElementById('screen-lose'),
      pause: doc.getElementById('screen-pause'),
      fuelFill: doc.getElementById('fuel-fill'),
      fuelText: doc.getElementById('fuel-text'),
      hullFill: doc.getElementById('hull-fill'),
      hullText: doc.getElementById('hull-text'),
      relicText: doc.getElementById('relic-text'),
      creditText: doc.getElementById('credit-text'),
      clockText: doc.getElementById('clock-text'),
      driveText: doc.getElementById('drive-text'),
      scanTip: doc.getElementById('scan-tip'),
      toast: doc.getElementById('toast'),
      winStats: doc.getElementById('win-stats'),
      loseStats: doc.getElementById('lose-stats'),
      loseReason: doc.getElementById('lose-reason'),
    };
    this._toastTimer = null;
  }

  hideAllScreens() {
    for (const key of ['title', 'win', 'lose', 'pause']) {
      this.el[key].classList.add('hidden');
    }
  }

  showTitle() {
    this.hideAllScreens();
    this.el.title.classList.remove('hidden');
  }

  showWin(stats) {
    this.hideAllScreens();
    this.el.winStats.textContent =
      `Waktu misi: ${stats.missionTime}  •  Kredit: ${stats.credits}  •  ` +
      `Penemuan: ${stats.discoveries}  •  Tabrakan: ${stats.collisions}`;
    this.el.win.classList.remove('hidden');
  }

  showLose(reason, stats) {
    this.hideAllScreens();
    this.el.loseReason.textContent = reason;
    this.el.loseStats.textContent =
      `Relik: ${stats.relics}/6  •  Kredit: ${stats.credits}  •  ` +
      `Penemuan: ${stats.discoveries}  •  Waktu misi: ${stats.missionTime}`;
    this.el.lose.classList.remove('hidden');
  }

  showPause(show) {
    this.el.pause.classList.toggle('hidden', !show);
  }

  /** updateHUD refreshes the gauges and counters every frame. */
  updateHUD(ship, missionSeconds, discoveries) {
    const fuelPct = Math.max(0, Math.round(ship.fuel));
    const hullPct = Math.max(0, Math.round(ship.hull));
    this.el.fuelFill.style.width = `${fuelPct}%`;
    this.el.fuelFill.classList.toggle('low', fuelPct <= 20);
    this.el.fuelText.textContent = `FUEL ${fuelPct}%`;
    this.el.hullFill.style.width = `${hullPct}%`;
    this.el.hullFill.classList.toggle('low', hullPct <= 25);
    this.el.hullText.textContent = `HULL ${hullPct}%`;
    this.el.relicText.textContent = `RELIK ${ship.relics}/6`;
    this.el.creditText.textContent = `KREDIT ${ship.credits}`;
    const totalMinutes = 14 * 60 + Math.floor(missionSeconds);
    const h = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    this.el.clockText.textContent =
      `JAM MISI ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    this.el.driveText.textContent = ship.hasIonDrive ? 'ION DRIVE ✓' : 'ION DRIVE —';
    this.el.driveText.classList.toggle('active', ship.hasIonDrive);
  }

  /** showScanTip shows the hovered body's name + distance near the cursor. */
  showScanTip(scan, mouseX, mouseY) {
    const tip = this.el.scanTip;
    if (!scan) {
      tip.classList.add('hidden');
      return;
    }
    const body = scan.body;
    const kindLabel = {
      planet: 'PLANET', station: 'STASIUN', relic: 'RELIK BINTANG', derelict: 'DERELICT',
    }[body.kind] || body.kind.toUpperCase();
    const status = body.discovered === false ? ' — belum ditemukan' : '';
    tip.textContent = `${kindLabel}: ${body.name} — ${scan.distance}u${status}`;
    tip.style.left = `${mouseX + 16}px`;
    tip.style.top = `${mouseY + 14}px`;
    tip.classList.remove('hidden');
  }

  /** toast shows a short one-line message at the bottom centre, then fades. */
  toast(text, ms) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add('hidden'), ms || 3600);
  }
}
