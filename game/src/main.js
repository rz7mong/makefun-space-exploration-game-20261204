// Lumen Drift — loop game dan state machine.
// State: title → play → (pause) → win / lose. Restart (R) dari mana saja.
// Semua sistem (dunia, kapal, log, audio, render, UI) dirangkai di sini.

import { createWorld, distanceBetween, asteroidPositionAt, WORLD_SIZE } from './world.js';
import {
  createShip,
  updateShipPhysics,
  bounceShipOffObstacle,
  findDockableStation,
  findLandablePlanet,
  dockAtStation,
  landOnPlanet,
  ASTEROID_DAMAGE,
  PLANET_DAMAGE,
} from './ship.js';
import { createInput, consumePressedKey, clearPressedKeys } from './input.js';
import { createMissionLog, addMissionLog, formatMissionTime } from './log.js';
import { createAudioEngine } from './audio.js';
import { createUi } from './ui.js';
import {
  drawWorldScene,
  drawMinimap,
  drawBigMap,
  findScanTarget,
  VIEW_WIDTH,
  VIEW_HEIGHT,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

const TOTAL_RELICS = 6;
const LOW_FUEL_THRESHOLD = 20;
const STRANDED_STATION_DISTANCE = 700;
const STRANDED_GRACE_SECONDS = 2.5;
const WIN_DELAY_SECONDS = 1.2;

const game = {
  state: 'title',
  world: createWorld(),
  ship: null,
  log: createMissionLog(),
  input: createInput(canvas),
  audio: createAudioEngine(),
  ui: createUi(),
  particles: [],
  missionTimeSeconds: 0,
  cameraX: 0,
  cameraY: 0,
  mapOpen: false,
  scanTarget: null,
  nearestRelic: null,
  strandedTimer: 0,
  winTimer: -1,
  loseReason: null,
  gateWarningAt: -10,
  titleTime: 0,
  discoveries: 0,
};

game.ship = createShip(game.world.spawn);

/** Kamera mengikuti kapal, dijepit di dalam batas dunia. */
function clampCamera() {
  game.cameraX = Math.max(
    0,
    Math.min(WORLD_SIZE - VIEW_WIDTH, game.ship.x - VIEW_WIDTH / 2),
  );
  game.cameraY = Math.max(
    0,
    Math.min(WORLD_SIZE - VIEW_HEIGHT, game.ship.y - VIEW_HEIGHT / 2),
  );
}

/** Kamera title: tetap — Ondar besar di kiri layar, Kestrel parkir
 * di depan sisi terang planet (kiri atas, di luar kotak judul),
 * bergoyang pelan. Posisi relatif terhadap radius planet. */
function updateTitleCamera(deltaSeconds) {
  game.titleTime += deltaSeconds;
  const ondar = game.world.planets[3];
  game.cameraX = Math.max(0, Math.min(WORLD_SIZE - VIEW_WIDTH, ondar.x - 330));
  game.cameraY = Math.max(0, Math.min(WORLD_SIZE - VIEW_HEIGHT, ondar.y - 330));
  const bob = Math.sin(game.titleTime * 0.8) * 8;
  game.ship.x = ondar.x - ondar.radius * 0.55;
  game.ship.y = ondar.y - ondar.radius * 0.35 + bob;
  game.ship.angle = -Math.PI / 4;
  game.ship.velocityX = 0;
  game.ship.velocityY = 0;
  game.ship.thrusting = false;
}

function spawnParticles(x, y, count, color, speed, size, lifeSeconds) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x,
      y,
      velocityX: Math.cos(angle) * velocity,
      velocityY: Math.sin(angle) * velocity,
      size: size * (0.6 + Math.random() * 0.8),
      color,
      life: lifeSeconds * (0.6 + Math.random() * 0.6),
      maxLife: lifeSeconds,
    });
  }
}

function updateParticles(deltaSeconds) {
  for (const particle of game.particles) {
    particle.x += particle.velocityX * deltaSeconds;
    particle.y += particle.velocityY * deltaSeconds;
    particle.life -= deltaSeconds;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
}

function nearestUncollectedRelic() {
  let best = null;
  let bestDistance = Infinity;
  for (const relic of game.world.relics) {
    if (relic.collected) continue;
    const d = distanceBetween(game.ship.x, game.ship.y, relic.x, relic.y);
    if (d < bestDistance) {
      best = relic;
      bestDistance = d;
    }
  }
  if (!best) return null;
  const dx = best.x - game.ship.x;
  const dy = best.y - game.ship.y;
  return {
    name: best.name,
    distance: Math.round(bestDistance),
    // Sudut kompas: 0 = utara (atas layar).
    angleDegrees: (Math.atan2(dx, -dy) * 180) / Math.PI,
  };
}

function nearestStationDistance() {
  let best = Infinity;
  for (const station of game.world.stations) {
    const d = distanceBetween(game.ship.x, game.ship.y, station.x, station.y);
    if (d < best) best = d;
  }
  return best;
}

function startGame() {
  game.world = createWorld();
  game.ship = createShip(game.world.spawn);
  game.log = createMissionLog();
  game.particles = [];
  game.missionTimeSeconds = 0;
  game.strandedTimer = 0;
  game.winTimer = -1;
  game.loseReason = null;
  game.mapOpen = false;
  game.discoveries = 0;
  game.audio.resume();
  game.state = 'play';
  game.ui.hideAllScreens();
  game.ui.setHudVisible(true);
  addMissionLog(game.log, 0, 'Misi dimulai: kumpulkan 6 Relik Bintang di sektor Lumen.');
  addMissionLog(game.log, 0, 'Kestrel lepas landas. Hemat fuel — thrust membakar, drift gratis.');
  addMissionLog(game.log, 0, 'Kompas menunjuk relik terdekat. Stasiun = refuel + repair.');
  game.ui.renderLog(game.log);
  clampCamera();
}

function restartGame() {
  game.audio.setThrustActive(false);
  startGame();
}

function winGame() {
  game.state = 'win';
  game.audio.setThrustActive(false);
  game.audio.playWinFanfare();
  game.ui.showWinScreen({
    missionTimeSeconds: game.missionTimeSeconds,
    credits: game.ship.credits,
    discoveries: game.discoveries,
    hull: game.ship.hull,
  });
}

function loseGame(reason) {
  game.state = 'lose';
  game.loseReason = reason;
  game.audio.setThrustActive(false);
  game.audio.playLoseDrone();
  game.ui.showLoseScreen(reason, {
    missionTimeSeconds: game.missionTimeSeconds,
    credits: game.ship.credits,
    relicsCollected: game.ship.relicsCollected,
  });
}

function collectRelic(relic) {
  relic.collected = true;
  game.ship.relicsCollected += 1;
  game.discoveries += 1;
  spawnParticles(relic.x, relic.y, 26, '#ffd65a', 160, 3.5, 1.1);
  spawnParticles(relic.x, relic.y, 12, '#fff3c4', 90, 2.5, 1.4);
  game.audio.playPickupRelic();
  addMissionLog(
    game.log,
    game.missionTimeSeconds,
    `RELIK DITEMUKAN — ${relic.name} (${game.ship.relicsCollected}/6). ${relic.note}.`,
  );
  game.ui.renderLog(game.log);
  if (game.ship.relicsCollected >= TOTAL_RELICS) {
    game.winTimer = WIN_DELAY_SECONDS;
  }
}

function salvageDerelict(derelict) {
  derelict.salvaged = true;
  game.ship.credits += derelict.creditReward;
  game.discoveries += 1;
  spawnParticles(derelict.x, derelict.y, 16, '#9aa0a8', 110, 3, 0.9);
  game.audio.playSalvage();
  if (derelict.grantsIonDrive) {
    game.ship.ionDrive = true;
    addMissionLog(
      game.log,
      game.missionTimeSeconds,
      `Derelict '${derelict.name}': +${derelict.creditReward} kredit, +Ion Drive — thrust kini hemat fuel, Gerbang Nebula terbuka!`,
    );
  } else {
    addMissionLog(
      game.log,
      game.missionTimeSeconds,
      `Derelict '${derelict.name}': +${derelict.creditReward} kredit. ${derelict.flavor}.`,
    );
  }
  game.ui.renderLog(game.log);
}

function updatePlay(deltaSeconds) {
  const { ship, world, input } = game;
  game.missionTimeSeconds += deltaSeconds;

  // --- Toggle peta besar / pause / restart.
  if (consumePressedKey(input, 'KeyM')) {
    game.mapOpen = !game.mapOpen;
  }
  if (consumePressedKey(input, 'Escape')) {
    game.state = 'pause';
    game.audio.setThrustActive(false);
    game.ui.showPauseScreen();
    return;
  }
  if (consumePressedKey(input, 'KeyR')) {
    restartGame();
    return;
  }
  if (game.mapOpen) {
    // Di peta besar, kapal diam; hanya M/Esc yang diproses.
    updateParticles(deltaSeconds);
    return;
  }

  // --- Fisika kapal.
  const thrusting = updateShipPhysics(ship, input, deltaSeconds, game.missionTimeSeconds);
  game.audio.setThrustActive(thrusting);
  if (thrusting) {
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    spawnParticles(backX, backY, 2, '#ffb35c', 60, 2.5, 0.5);
  }

  // --- Gerbang nebula: tanpa Ion Drive, kapal didorong keluar.
  const gate = world.nebulaGate;
  const gateDistance = distanceBetween(ship.x, ship.y, gate.centerX, gate.centerY);
  if (!ship.ionDrive && gateDistance < gate.radius + 10) {
    let nx = ship.x - gate.centerX;
    let ny = ship.y - gate.centerY;
    const length = Math.hypot(nx, ny);
    // Kasus degenerat (tepat di pusat gerbang): pakai normal default (1, 0)
    // agar kapal tidak terjebak di dalam gerbang.
    if (length < 0.001) {
      nx = 1;
      ny = 0;
    } else {
      nx /= length;
      ny /= length;
    }
    ship.x = gate.centerX + nx * (gate.radius + 12);
    ship.y = gate.centerY + ny * (gate.radius + 12);
    const along = ship.velocityX * nx + ship.velocityY * ny;
    if (along < 0) {
      ship.velocityX -= 1.6 * along * nx;
      ship.velocityY -= 1.6 * along * ny;
    }
    if (game.missionTimeSeconds - game.gateWarningAt > 4) {
      game.gateWarningAt = game.missionTimeSeconds;
      addMissionLog(
        game.log,
        game.missionTimeSeconds,
        'Gerbang Nebula menolak Kestrel — butuh artefak Ion Drive (cari di derelict).',
      );
      game.ui.renderLog(game.log);
    }
  }

  // --- Tabrakan asteroid.
  for (const asteroid of world.asteroids) {
    const pos = asteroidPositionAt(asteroid, game.missionTimeSeconds);
    const damage = bounceShipOffObstacle(
      ship, pos.x, pos.y, asteroid.size, ASTEROID_DAMAGE, game.missionTimeSeconds,
    );
    if (damage > 0) {
      spawnParticles(ship.x, ship.y, 18, '#ffb35c', 180, 3, 0.8);
      game.audio.playCollisionThud();
      addMissionLog(
        game.log,
        game.missionTimeSeconds,
        `Tabrakan asteroid (${asteroid.beltName}) — hull -${damage} (tersisa ${Math.round(ship.hull)}).`,
      );
      game.ui.renderLog(game.log);
    }
  }

  // --- Tabrakan planet.
  for (const planet of world.planets) {
    const damage = bounceShipOffObstacle(
      ship, planet.x, planet.y, planet.radius, PLANET_DAMAGE, game.missionTimeSeconds,
    );
    if (damage > 0) {
      spawnParticles(ship.x, ship.y, 12, '#c2b3a1', 140, 3, 0.7);
      game.audio.playCollisionThud();
      addMissionLog(
        game.log,
        game.missionTimeSeconds,
        `Kestrel menyenggol ${planet.name} — hull -${damage}.`,
      );
      game.ui.renderLog(game.log);
    }
    // Penemuan planet pertama kali (masuk radius 500).
    if (!planet.discovered && distanceBetween(ship.x, ship.y, planet.x, planet.y) < planet.radius + 500) {
      planet.discovered = true;
      game.discoveries += 1;
      addMissionLog(
        game.log,
        game.missionTimeSeconds,
        `Planet ditemukan: ${planet.name} (${planet.kind}) — ${planet.description}`,
      );
      game.ui.renderLog(game.log);
    }
  }

  // --- Pickup relik.
  for (const relic of world.relics) {
    if (relic.collected) continue;
    if (distanceBetween(ship.x, ship.y, relic.x, relic.y) < relic.radius + ship.radius) {
      collectRelic(relic);
    }
  }

  // --- Interaksi E: dock stasiun / singgah planet / salvage derelict.
  let promptText = null;
  const station = findDockableStation(ship, world);
  const planet = station ? null : findLandablePlanet(ship, world);
  let derelict = null;
  if (!station && !planet) {
    for (const candidate of world.derelicts) {
      if (candidate.salvaged) continue;
      if (distanceBetween(ship.x, ship.y, candidate.x, candidate.y) < candidate.radius + 20) {
        derelict = candidate;
        break;
      }
    }
  }
  if (station) promptText = `Tekan E — Dock di ${station.name} (refuel + repair)`;
  else if (planet) promptText = `Tekan E — Singgah di ${planet.name} (+${30} fuel)`;
  else if (derelict) promptText = `Tekan E — Salvage derelict '${derelict.name}'`;
  game.ui.setPrompt(promptText);

  if (consumePressedKey(input, 'KeyE') && game.missionTimeSeconds >= ship.dockCooldownUntil) {
    if (station) {
      const summary = dockAtStation(ship, station, game.missionTimeSeconds);
      game.discoveries += 1;
      game.audio.playDockChime();
      addMissionLog(game.log, game.missionTimeSeconds, summary.logLine);
      addMissionLog(game.log, game.missionTimeSeconds, summary.dialogLine);
      game.ui.renderLog(game.log);
    } else if (planet) {
      const summary = landOnPlanet(ship, planet, game.missionTimeSeconds);
      game.audio.playDockChime();
      addMissionLog(game.log, game.missionTimeSeconds, summary.logLine);
      game.ui.renderLog(game.log);
    } else if (derelict) {
      salvageDerelict(derelict);
    }
  }

  // --- Alarm fuel rendah.
  if (ship.fuel > 0 && ship.fuel < LOW_FUEL_THRESHOLD) {
    game.audio.playLowFuelAlarm(game.missionTimeSeconds);
  }

  // --- Kalah: fuel 0 dan jauh dari stasiun (terdampar).
  if (ship.fuel <= 0) {
    if (nearestStationDistance() > STRANDED_STATION_DISTANCE) {
      game.strandedTimer += deltaSeconds;
      game.ui.setPrompt(
        `FUEL HABIS — Kestrel melayang tanpa daya... (${Math.ceil(STRANDED_GRACE_SECONDS - game.strandedTimer)} dtk)`,
      );
      if (game.strandedTimer >= STRANDED_GRACE_SECONDS) {
        loseGame('stranded');
        return;
      }
    } else {
      game.strandedTimer = 0;
      game.ui.setPrompt('FUEL HABIS — melayang ke stasiun terdekat untuk docking!');
    }
  } else {
    game.strandedTimer = 0;
  }

  // --- Kalah: hull 0.
  if (ship.hull <= 0) {
    spawnParticles(ship.x, ship.y, 30, '#ffb35c', 220, 4, 1.2);
    loseGame('destroyed');
    return;
  }

  // --- Menang: 6 relik (setelah jeda kilau emas).
  if (game.winTimer > 0) {
    game.winTimer -= deltaSeconds;
    if (game.winTimer <= 0) {
      winGame();
      return;
    }
  }

  // --- Scan mouse: nama + jarak benda di bawah kursor.
  if (input.mouseInside) {
    const mouseWorldX = game.cameraX + input.mouseX;
    const mouseWorldY = game.cameraY + input.mouseY;
    game.scanTarget = findScanTarget(game, mouseWorldX, mouseWorldY);
  } else {
    game.scanTarget = null;
  }
  game.ui.setScanInfo(game.scanTarget);

  // --- HUD + minimap.
  game.nearestRelic = nearestUncollectedRelic();
  game.ui.updateHud({
    fuel: ship.fuel,
    hull: ship.hull,
    relicsCollected: ship.relicsCollected,
    credits: ship.credits,
    missionTimeSeconds: game.missionTimeSeconds,
    ionDrive: ship.ionDrive,
    nearestRelic: game.nearestRelic,
  });
  updateParticles(deltaSeconds);
  clampCamera();
}

function renderFrame() {
  // Di layar title, label kecil relik/derelict disembunyikan agar tidak
  // menembus overlay judul.
  const showSmallLabels = game.state === 'play' || game.state === 'pause';
  drawWorldScene(ctx, game, showSmallLabels);
  if (game.state === 'play' || game.state === 'pause') {
    if (game.mapOpen) drawBigMap(ctx, game);
    drawMinimap(minimapCtx, game);
  }
}

let lastTimestamp = 0;
function gameLoop(timestamp) {
  const deltaSeconds = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000 || 0));
  lastTimestamp = timestamp;

  if (game.state === 'title') {
    updateTitleCamera(deltaSeconds);
    if (consumePressedKey(game.input, 'Enter') || consumePressedKey(game.input, 'Space')) {
      startGame();
    }
  } else if (game.state === 'play') {
    updatePlay(deltaSeconds);
  } else if (game.state === 'pause') {
    if (consumePressedKey(game.input, 'Escape') || consumePressedKey(game.input, 'Enter')) {
      game.state = 'play';
      game.ui.hideAllScreens();
      game.ui.setHudVisible(true);
    }
    if (consumePressedKey(game.input, 'KeyR')) restartGame();
  } else if (game.state === 'win' || game.state === 'lose') {
    if (consumePressedKey(game.input, 'KeyR') || consumePressedKey(game.input, 'Enter')) {
      restartGame();
    }
  }

  renderFrame();
  clearPressedKeys(game.input);
  requestAnimationFrame(gameLoop);
}

// --- Tombol layar.
game.ui.bindButtons(
  {
    onStart: () => startGame(),
    onRestart: () => restartGame(),
    onResume: () => {
      game.state = 'play';
      game.ui.hideAllScreens();
      game.ui.setHudVisible(true);
    },
  },
  game.audio,
);

// --- Keadaan awal: title + HUD disembunyikan.
game.ui.showTitleScreen();
updateTitleCamera(0);
requestAnimationFrame(gameLoop);

// --- Debug hook untuk verifikasi otomatis (tidak memengaruhi gameplay normal).
window.__lumenDebug = {
  getState() {
    return {
      state: game.state,
      fuel: game.ship.fuel,
      hull: game.ship.hull,
      relics: game.ship.relicsCollected,
      credits: game.ship.credits,
      x: game.ship.x,
      y: game.ship.y,
      missionTimeSeconds: game.missionTimeSeconds,
      ionDrive: game.ship.ionDrive,
      logEntries: game.log.entries.length,
      audio: game.audio.getState(),
      spawn: { x: game.world.spawn.x, y: game.world.spawn.y },
      nearestAsteroidDistance: game.world.spawn.nearestAsteroidDistance,
    };
  },
  teleport(x, y) {
    game.ship.x = x;
    game.ship.y = y;
    game.ship.velocityX = 0;
    game.ship.velocityY = 0;
    clampCamera();
  },
  setFuel(value) {
    game.ship.fuel = value;
  },
  setHull(value) {
    game.ship.hull = value;
  },
  setRelics(count) {
    const target = Math.max(0, Math.min(TOTAL_RELICS, count));
    game.world.relics.forEach((relic, index) => {
      relic.collected = index < target;
    });
    game.ship.relicsCollected = target;
  },
  giveIonDrive() {
    game.ship.ionDrive = true;
  },
  startGame() {
    startGame();
  },
};
