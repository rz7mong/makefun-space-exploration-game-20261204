// main.js — Lumen Drift game loop and state machine.
// States: title / play / win / lose / pause. Wires world, ship, input,
// render, log, audio and UI together. No network, no assets, canvas only.

import { generateWorld, distance, nearestStation } from './world.js';
import {
  createShip, updateShip, checkAsteroidCollisions, tryDock,
  dockableTarget, isStranded,
} from './ship.js';
import { Input, scanHoveredBody } from './input.js';
import { computeCamera, drawWorldFrame } from './render.js';
import { DiscoveryLog } from './log.js';
import { AudioEngine } from './audio.js';
import { GameUI } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ui = new GameUI(document);
const input = new Input();
input.attach(canvas);
const audio = new AudioEngine();
const log = new DiscoveryLog(document.getElementById('log-entries'));

let world = generateWorld();
let ship = createShip(world.spawn);
let state = 'title';
let missionSeconds = 0;
let discoveries = 0;
let collisions = 0;
let particles = [];
let showMap = false;
let lastTime = performance.now();
let gateWarnedAt = -10000;
let lowFuelWarned = false;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

/** missionStats builds the numbers shown on the win/lose screens. */
function missionStats() {
  const totalMinutes = 14 * 60 + Math.floor(missionSeconds);
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return {
    missionTime: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    credits: ship.credits,
    discoveries,
    collisions,
    relics: ship.relics,
  };
}

/** spawnBurst creates a golden particle burst (relic pickup / collision). */
function spawnBurst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2,
      color, size: 2 + Math.random() * 3,
    });
  }
}

/** startGame begins a fresh run from the title screen. */
function startGame() {
  audio.ensureAudioContext();
  state = 'play';
  ui.hideAllScreens();
  log.addLog('Kestrel lepas landas dari Stasiun Meridian. Cari 6 Relik Bintang.', 'info', missionSeconds);
  log.addLog('Petunjuk: W thrust, A/D putar, E dock, M peta, R restart.', 'info', missionSeconds);
}

/** restartGame resets the whole run (same seeded world, fresh ship). */
function restartGame() {
  world = generateWorld();
  ship = createShip(world.spawn);
  missionSeconds = 0;
  discoveries = 0;
  collisions = 0;
  particles = [];
  showMap = false;
  gateWarnedAt = 0;
  lowFuelWarned = false;
  log.clear();
  state = 'play';
  ui.hideAllScreens();
  log.addLog('Misi baru dimulai. Kestrel siap terbang.', 'info', missionSeconds);
}

/** endGameWin shows the victory screen with mission stats. */
function endGameWin() {
  state = 'win';
  audio.setThrust(false);
  audio.winFanfare();
  ui.updateHUD(ship, missionSeconds, discoveries);
  ui.showWin(missionStats());
  log.addLog('SEMUA RELIK TERKUMPUL — sektor Lumen kembali bercahaya.', 'relic', missionSeconds);
}

/** endGameLose shows the game-over screen with the cause of death. */
function endGameLose(reason) {
  state = 'lose';
  audio.setThrust(false);
  audio.loseDrone();
  ui.updateHUD(ship, missionSeconds, discoveries);
  ui.showLose(reason, missionStats());
  log.addLog(`MISI GAGAL — ${reason}`, 'danger', missionSeconds);
}

/** discoverBody logs a first sighting of a planet, station or derelict. */
function discoverBody(body, text, kind) {
  if (body.discovered) return;
  body.discovered = true;
  discoveries++;
  log.addLog(text, kind || 'discovery', missionSeconds);
  audio.discoveryBlip();
}

/** salvageDerelict collects a wreck's credits (and the Ion Drive). */
function salvageDerelict(wreck) {
  if (wreck.salvaged) return;
  wreck.salvaged = true;
  discoveries++;
  ship.credits += wreck.credits;
  if (wreck.givesIonDrive) {
    ship.hasIonDrive = true;
    log.addLog(
      `Derelict '${wreck.name}': +${wreck.credits} kredit, +Ion Drive — gerbang nebula kini bisa ditembus.`,
      'relic', missionSeconds,
    );
    ui.toast('ARTEFAK: Ion Drive terpasang! Gerbang nebula terbuka.', 4200);
  } else {
    log.addLog(`Derelict '${wreck.name}': +${wreck.credits} kredit salvage.`, 'discovery', missionSeconds);
  }
  audio.discoveryBlip();
  spawnBurst(wreck.x, wreck.y, '#ffd27d', 14, 90);
}

/** collectRelic picks up one Star Relic: gold burst, log, blip, counter. */
function collectRelic(relic) {
  if (relic.collected) return;
  relic.collected = true;
  relic.discovered = true;
  discoveries++;
  ship.relics++;
  log.addLog(
    `RELIK DITEMUKAN — ${relic.name} (${ship.relics}/6). Cahayanya berdenyut seperti detak jantung bintang.`,
    'relic', missionSeconds,
  );
  ui.toast(`★ ${relic.name} ditemukan! (${ship.relics}/6)`, 3600);
  audio.pickupBlip();
  spawnBurst(relic.x, relic.y, '#ffd75a', 40, 180);
  spawnBurst(relic.x, relic.y, '#fff3c4', 20, 90);
  if (ship.relics >= 6) endGameWin();
}

/** checkDiscoveries runs every frame: proximity discovery + relic pickup. */
function checkDiscoveries() {
  for (const planet of world.planets) {
    if (!planet.discovered && distance(ship.x, ship.y, planet.x, planet.y) < planet.radius + 260) {
      discoverBody(planet, `Planet ${planet.name}: ${planet.desc}`, 'discovery');
    }
  }
  for (const station of world.stations) {
    if (!station.discovered && distance(ship.x, ship.y, station.x, station.y) < station.radius + 220) {
      discoverBody(station, `${station.name} ditemukan. ${station.desc}`, 'discovery');
    }
  }
  for (const wreck of world.derelicts) {
    if (!wreck.salvaged && distance(ship.x, ship.y, wreck.x, wreck.y) < 170) {
      salvageDerelict(wreck);
    }
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    const d = distance(ship.x, ship.y, relic.x, relic.y);
    if (!relic.discovered && d < 320) {
      relic.discovered = true;
      log.addLog(`Sinyal relik terdeteksi: ${relic.name} — ${Math.round(d)}u dari Kestrel.`, 'info', missionSeconds);
      audio.discoveryBlip();
    }
    if (d < 70) collectRelic(relic);
  }
  if (!world.nebulaGate.discovered &&
      distance(ship.x, ship.y, world.nebulaGate.x, world.nebulaGate.y) < world.nebulaGate.radius + 200) {
    discoverBody(world.nebulaGate, `Gerbang Nebula: ${world.nebulaGate.desc}`, 'discovery');
  }
}

/** enforceNebulaGate bounces ships without the Ion Drive out of the storm. */
function enforceNebulaGate() {
  const gate = world.nebulaGate;
  const d = distance(ship.x, ship.y, gate.x, gate.y);
  if (d >= gate.radius || ship.hasIonDrive) return;
  // Push-out direction: away from the gate centre; at the exact centre the
  // direction is undefined, so push toward the sector centre instead.
  let nx = (ship.x - gate.x) / (d || 1);
  let ny = (ship.y - gate.y) / (d || 1);
  if (d < 1) {
    const inv = 1 / Math.hypot(gate.x - 3000, gate.y - 3000);
    nx = (3000 - gate.x) * inv;
    ny = (3000 - gate.y) * inv;
  }
  ship.x = gate.x + nx * (gate.radius + 12);
  ship.y = gate.y + ny * (gate.radius + 12);
  ship.vx = nx * 120;
  ship.vy = ny * 120;
  const now = performance.now();
  if (now - gateWarnedAt > 5000) {
    gateWarnedAt = now;
    log.addLog('Gerbang nebula menolak Kestrel — badai ungu terlalu kuat tanpa Ion Drive.', 'danger', missionSeconds);
    ui.toast('Gerbang Nebula terkunci — cari Ion Drive di derelict!', 3600);
    audio.collisionThud();
  }
}

/** updatePlay advances one frame of active gameplay. */
function updatePlay(dt) {
  missionSeconds += dt;
  const thrusting = updateShip(ship, input, dt);
  audio.setThrust(thrusting);

  if (input.brake) {
    ship.vx *= Math.pow(0.05, dt);
    ship.vy *= Math.pow(0.05, dt);
  }

  const hit = checkAsteroidCollisions(ship, world.asteroids);
  if (hit) {
    collisions++;
    log.addLog(`Tabrakan asteroid! Hull -${12}. Lambung Kestrel berderit.`, 'danger', missionSeconds);
    ui.toast('Tabrakan asteroid! Hull -12', 2400);
    audio.collisionThud();
    spawnBurst(ship.x, ship.y, '#ff8a5a', 18, 140);
  }

  enforceNebulaGate();
  checkDiscoveries();

  if (input.wasPressed('KeyE')) {
    const dockLine = tryDock(ship, world);
    if (dockLine) {
      log.addLog(dockLine, 'event', missionSeconds);
      ui.toast(dockLine, 3600);
      audio.dockingChime();
    } else {
      const nearRelic = world.relics.find(
        (r) => !r.collected && distance(ship.x, ship.y, r.x, r.y) < 140,
      );
      if (nearRelic) collectRelic(nearRelic);
    }
  }

  for (const rock of world.asteroids) rock.rot += rock.spin * dt;

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);

  if (ship.fuel <= 20 && ship.fuel > 0) {
    audio.lowFuelAlarm();
    if (!lowFuelWarned) {
      lowFuelWarned = true;
      log.addLog('PERINGATAN: fuel rendah! Cari stasiun terdekat untuk isi ulang.', 'danger', missionSeconds);
    }
  } else if (ship.fuel > 20) {
    lowFuelWarned = false;
  }

  if (ship.hull <= 0) {
    endGameLose('Hull Kestrel hancur berkeping-keping di sabuk asteroid.');
    return;
  }
  if (isStranded(ship, world)) {
    const near = nearestStation(world, ship.x, ship.y);
    endGameLose(`Fuel habis dan terdampar ${Math.round(near.distance)}u dari ${near.station.name}.`);
  }
}

/** updateScan positions the hover tooltip over the body under the mouse. */
function updateScan() {
  if (state !== 'play' || !input.mouse.inside) {
    ui.showScanTip(null);
    return;
  }
  const camera = computeCamera(ship, canvas.width, canvas.height);
  const wx = input.mouse.x + camera.x;
  const wy = input.mouse.y + camera.y;
  const scan = scanHoveredBody(world, wx, wy);
  ui.showScanTip(scan, input.mouse.x, input.mouse.y);
}

/** frame is the requestAnimationFrame loop: input, update, render. */
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (state === 'title') {
    if (input.wasPressed('Enter')) startGame();
    if (input.wasPressed('KeyR')) restartGame();
    // Title screen: slow cinematic drift around the spawn planet.
    ship.angle += dt * 0.1;
  } else if (state === 'play') {
    if (input.wasPressed('Escape')) {
      state = 'pause';
      audio.setThrust(false);
      ui.showPause(true);
    } else if (input.wasPressed('KeyM')) {
      showMap = !showMap;
    } else if (input.wasPressed('KeyR')) {
      restartGame();
    } else {
      updatePlay(dt);
    }
  } else if (state === 'pause') {
    audio.setThrust(false);
    if (input.wasPressed('Escape') || input.wasPressed('Enter')) {
      state = 'play';
      ui.showPause(false);
    } else if (input.wasPressed('KeyR')) {
      restartGame();
    }
  } else if (state === 'win' || state === 'lose') {
    if (input.wasPressed('Enter') || input.wasPressed('KeyR')) restartGame();
  }

  const camera = computeCamera(ship, canvas.width, canvas.height);
  drawWorldFrame(ctx, world, ship, camera, canvas.width, canvas.height, time, particles, showMap && state === 'play');
  if (state === 'play') {
    ui.updateHUD(ship, missionSeconds, discoveries);
    updateScan();
    const dock = dockableTarget(ship, world);
    const toastEl = document.getElementById('toast');
    if (dock && !showMap && toastEl.classList.contains('hidden')) {
      ui.toast(`Tekan E untuk docking di ${dock.target.name}`, 1200);
    }
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// Restart buttons on the win / lose / pause screens.
document.getElementById('btn-restart-win').addEventListener('click', () => {
  audio.ensureAudioContext();
  restartGame();
});
document.getElementById('btn-restart-lose').addEventListener('click', () => {
  audio.ensureAudioContext();
  restartGame();
});
document.getElementById('btn-resume').addEventListener('click', () => {
  state = 'play';
  ui.showPause(false);
});
document.getElementById('btn-restart-pause').addEventListener('click', () => {
  audio.ensureAudioContext();
  restartGame();
});
document.getElementById('btn-start').addEventListener('click', () => startGame());

ui.showTitle();
log.addLog('Selamat datang di sektor Lumen, pilot. 6 Relik Bintang menanti.', 'info', 0);
requestAnimationFrame(frame);

/**
 * window.__lumenDebug — test-only hook: exposes state and teleport helpers
 * for automated play-testing. It never changes normal gameplay.
 */
window.__lumenDebug = {
  get state() { return state; },
  get ship() { return ship; },
  get world() { return world; },
  get missionSeconds() { return missionSeconds; },
  get discoveries() { return discoveries; },
  get logCount() { return log.count; },
  startGame,
  restartGame,
  teleport(x, y) {
    ship.x = x;
    ship.y = y;
    ship.vx = 0;
    ship.vy = 0;
  },
  teleportToRelic(i) {
    const relic = world.relics[i];
    if (relic) this.teleport(relic.x + 40, relic.y);
  },
  teleportToDerelict(name) {
    const wreck = world.derelicts.find((d) => d.name === name);
    if (wreck) this.teleport(wreck.x + 40, wreck.y);
  },
  teleportToStation(i) {
    const station = world.stations[i];
    if (station) this.teleport(station.x + 80, station.y);
  },
  collectRelic(i) {
    const relic = world.relics[i];
    if (relic) collectRelic(relic);
  },
  collectAllRelics() {
    for (const relic of world.relics) collectRelic(relic);
  },
  setFuel(v) { ship.fuel = v; },
  setHull(v) { ship.hull = v; },
  giveIonDrive() { ship.hasIonDrive = true; },
  audioState() { return audio.ctx ? audio.ctx.state : 'none'; },
};
