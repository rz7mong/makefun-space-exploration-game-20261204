/**
 * main.js — Loop game & state machine "Lumen Drift".
 *
 * State: title → play ⇄ pause → win / lose (stub tahap 1; kondisi
 * menang/kalah penuh di tahap 2). Mengoordinasi dunia, kapal, input,
 * dan render; memelihara log penemuan dan jam misi.
 */

import { generateSectorWorld, findNearestUncollectedRelic, WORLD_SEED } from './world.js';
import {
  createSalvageShip,
  updateSalvageShip,
  checkAsteroidCollisions,
  checkPlanetCollisions,
  tryDockAtStation,
  isShipStranded,
  isShipDestroyed,
  currentShipSpeed,
} from './ship.js';
import {
  createInputState,
  attachKeyboardAndMouseControls,
  updateMouseScan,
  clearEdgeTriggeredInput,
} from './input.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  createCamera,
  updateCameraToFollowShip,
  clearDeepSpaceBackground,
  drawStarfieldParallax,
  drawNebulaClouds,
  drawPlanetWithAtmosphere,
  drawSpaceStation,
  drawStarRelic,
  drawDerelictWreck,
  drawAsteroidField,
  drawSalvageShip,
  drawHudPanels,
  drawDiscoveryLogPanel,
  drawSectorMinimap,
  drawNearestRelicCompass,
  drawMouseScanReadout,
  drawDockMessage,
  drawTitleScreen,
  drawPauseOverlay,
  drawEndScreen,
  formatMissionTime,
} from './render.js';

export const GAME_STATES = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSE: 'pause',
  WIN: 'win',
  LOSE: 'lose',
};

/** Keadaan game baru: dunia seeded + kapal + log awal. */
export function createLumenDriftGame() {
  const world = generateSectorWorld(WORLD_SEED);
  const ship = createSalvageShip(world);
  return {
    state: GAME_STATES.TITLE,
    world,
    ship,
    camera: createCamera(),
    input: createInputState(),
    missionTimeSeconds: 0,
    elapsedSeconds: 0,
    discoveryLog: [],
    showLargeMap: false,
    winStats: null,
    loseReason: '',
  };
}

/** Menambah satu baris ke log penemuan (jam misi + pesan). */
export function addDiscoveryLogEntry(game, message) {
  const stamp = formatMissionTime(game.missionTimeSeconds);
  game.discoveryLog.push(`LOG ${stamp} — ${message}`);
  if (game.discoveryLog.length > 40) {
    game.discoveryLog.shift();
  }
}

/** Memulai ulang misi dari awal (tombol R). */
export function restartLumenDriftGame(game) {
  const fresh = createLumenDriftGame();
  fresh.state = GAME_STATES.PLAY;
  fresh.discoveryLog.push('LOG 00:00 — Misi dimulai. Kestrel lepas dari Stasiun Meridian.');
  fresh.discoveryLog.push('LOG 00:00 — Tujuan: kumpulkan 6 Relik Bintang di Sektor Lumen.');
  return fresh;
}

/** Satu langkah simulasi (delta detik): gerak kapal + tabrakan + kondisi akhir. */
export function stepLumenDriftGame(game, deltaSeconds) {
  if (game.state !== GAME_STATES.PLAY) return;
  const { ship, world, input } = game;

  game.missionTimeSeconds += deltaSeconds;
  // elapsedSeconds (animasi) hanya ditambah oleh loop utama, bukan di sini.

  updateSalvageShip(
    ship,
    { thrust: input.thrust, rotateLeft: input.rotateLeft, rotateRight: input.rotateRight, brake: input.brake },
    deltaSeconds,
    world,
  );

  // Asteroid berotasi + melayang pelan.
  for (const asteroid of world.asteroids) {
    asteroid.angle += asteroid.spin * deltaSeconds;
    asteroid.x += asteroid.driftX * deltaSeconds;
    asteroid.y += asteroid.driftY * deltaSeconds;
  }

  const hitAsteroid = checkAsteroidCollisions(ship, world);
  if (hitAsteroid !== null) {
    addDiscoveryLogEntry(game, `Tabrakan asteroid! Hull −12 (sisa ${Math.ceil(ship.hull)}).`);
  }
  const hitPlanet = checkPlanetCollisions(ship, world);
  if (hitPlanet !== null) {
    addDiscoveryLogEntry(game, `Benturan ${hitPlanet.name}. Hull −6 (sisa ${Math.ceil(ship.hull)}).`);
  }

  if (input.dockPressed) {
    const station = tryDockAtStation(ship, world);
    if (station !== null) {
      addDiscoveryLogEntry(game, `Dock di ${station.name}: fuel penuh, hull diperbaiki.`);
    }
  }

  if (input.mapPressed) {
    game.showLargeMap = !game.showLargeMap;
  }

  // Kondisi akhir (tahap 1: deteksi saja; layar penuh di tahap 2).
  if (isShipDestroyed(ship)) {
    game.state = GAME_STATES.LOSE;
    game.loseReason = 'Hull Kestrel hancur oleh tabrakan asteroid.';
    return;
  }
  if (isShipStranded(ship)) {
    game.state = GAME_STATES.LOSE;
    game.loseReason = 'Fuel habis dan Kestrel terdampar jauh dari stasiun.';
    return;
  }
  if (ship.relicsCollected >= 6) {
    game.state = GAME_STATES.WIN;
    game.winStats = {
      missionTimeSeconds: game.missionTimeSeconds,
      credits: ship.credits,
      discoveries: game.discoveryLog.length,
    };
  }
}

/** Menggambar satu frame penuh sesuai state saat ini. */
export function renderLumenDriftFrame(ctx, game, canvasWidth, canvasHeight) {
  const { world, ship, camera } = game;
  updateCameraToFollowShip(camera, ship, canvasWidth, canvasHeight);
  updateMouseScan(game.input, world, camera, canvasWidth, canvasHeight);

  clearDeepSpaceBackground(ctx, canvasWidth, canvasHeight);
  drawStarfieldParallax(ctx, world, camera, canvasWidth, canvasHeight, game.elapsedSeconds);
  drawNebulaClouds(ctx, world, camera, canvasWidth, canvasHeight);

  for (const planet of world.planets) {
    drawPlanetWithAtmosphere(ctx, planet, camera, canvasWidth, canvasHeight, game.elapsedSeconds);
  }
  for (const station of world.stations) {
    drawSpaceStation(ctx, station, camera, canvasWidth, canvasHeight, game.elapsedSeconds);
  }
  for (const relic of world.relics) {
    drawStarRelic(ctx, relic, camera, canvasWidth, canvasHeight, game.elapsedSeconds);
  }
  for (const derelict of world.derelicts) {
    drawDerelictWreck(ctx, derelict, camera, canvasWidth, canvasHeight, game.elapsedSeconds);
  }
  drawAsteroidField(ctx, world, camera, canvasWidth, canvasHeight);
  drawSalvageShip(ctx, ship, camera, canvasWidth, canvasHeight, game.elapsedSeconds);

  if (game.state === GAME_STATES.TITLE) {
    drawTitleScreen(ctx, canvasWidth, canvasHeight, game.elapsedSeconds);
    return;
  }

  drawHudPanels(ctx, game, canvasWidth, canvasHeight);
  drawDiscoveryLogPanel(ctx, game, canvasWidth, canvasHeight);
  drawSectorMinimap(ctx, world, ship, canvasWidth, canvasHeight);
  const nearestRelic = findNearestUncollectedRelic(world, ship.x, ship.y);
  drawNearestRelicCompass(ctx, nearestRelic, ship, canvasWidth, canvasHeight);
  drawMouseScanReadout(ctx, game.input, canvasWidth, canvasHeight);
  drawDockMessage(ctx, ship.dockMessage, canvasWidth, canvasHeight);

  if (game.showLargeMap) {
    drawLargeMapOverlay(ctx, game, canvasWidth, canvasHeight);
  }
  if (game.state === GAME_STATES.PAUSE) {
    drawPauseOverlay(ctx, canvasWidth, canvasHeight);
  }
  if (game.state === GAME_STATES.WIN) {
    drawEndScreen(ctx, 'SEKTOR LUMEN SELAMAT', 'Keenam Relik Bintang kembali ke tangan Kestrel.', canvasWidth, canvasHeight);
  }
  if (game.state === GAME_STATES.LOSE) {
    drawEndScreen(ctx, 'MISI GAGAL', game.loseReason, canvasWidth, canvasHeight);
  }
}

/** Peta besar (tombol M): seluruh sektor dalam satu layar. */
function drawLargeMapOverlay(ctx, game, canvasWidth, canvasHeight) {
  const { world, ship } = game;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.82)';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(60, 50, canvasWidth - 120, canvasHeight - 100);

  ctx.fillStyle = '#7df9ff';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PETA SEKTOR LUMEN — tekan M untuk menutup', canvasWidth / 2, 78);

  const mapX = 80;
  const mapY = 100;
  const mapWidth = canvasWidth - 160;
  const mapHeight = canvasHeight - 180;
  const plotX = (x) => mapX + (x / world.width) * mapWidth;
  const plotY = (y) => mapY + (y / world.height) * mapHeight;

  for (const planet of world.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(plotX(planet.x), plotY(planet.y), 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '13px "Consolas", "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(planet.name, plotX(planet.x) + 14, plotY(planet.y) + 4);
  }
  for (const station of world.stations) {
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(plotX(station.x) - 6, plotY(station.y) - 6, 12, 12);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '13px "Consolas", "DejaVu Sans Mono", monospace';
    ctx.fillText(station.name, plotX(station.x) + 12, plotY(station.y) + 4);
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(plotX(relic.x), plotY(relic.y), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(plotX(ship.x), plotY(ship.y));
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, 10);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
}

/** Boot game: pasang canvas, input, loop requestAnimationFrame. */
export function startLumenDrift(canvas) {
  const ctx = canvas.getContext('2d');
  let game = createLumenDriftGame();
  game.discoveryLog.push('LOG 00:00 — Kestrel siap. Tekan ENTER untuk terbang.');
  game.discoveryLog.push('LOG 00:00 — Tujuan: kumpulkan 6 Relik Bintang di Sektor Lumen.');
  const detachControls = attachKeyboardAndMouseControls(game.input, canvas);

  // Ukuran canvas mengikuti jendela, menjaga rasio 1280×720.
  function resizeGameCanvas() {
    const scale = Math.min(window.innerWidth / CANVAS_WIDTH, window.innerHeight / CANVAS_HEIGHT);
    canvas.width = Math.floor(CANVAS_WIDTH * scale);
    canvas.height = Math.floor(CANVAS_HEIGHT * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  resizeGameCanvas();
  window.addEventListener('resize', resizeGameCanvas);

  let lastTimestamp = performance.now();
  let statusLine = document.getElementById('status-line');

  function gameLoopFrame(timestamp) {
    const deltaSeconds = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    game.elapsedSeconds += deltaSeconds;

    if (game.input.startPressed && game.state === GAME_STATES.TITLE) {
      game.state = GAME_STATES.PLAY;
      addDiscoveryLogEntry(game, 'Misi dimulai. Kestrel lepas dari Stasiun Meridian.');
    }
    if (game.input.pausePressed) {
      if (game.state === GAME_STATES.PLAY) game.state = GAME_STATES.PAUSE;
      else if (game.state === GAME_STATES.PAUSE) game.state = GAME_STATES.PLAY;
    }
    if (game.input.restartPressed && game.state !== GAME_STATES.TITLE) {
      const freshInput = game.input;
      game = restartLumenDriftGame(game);
      game.input = freshInput;
      game.camera = createCamera();
    }

    stepLumenDriftGame(game, deltaSeconds);
    renderLumenDriftFrame(ctx, game, canvas.width, canvas.height);
    clearEdgeTriggeredInput(game.input);

    if (statusLine !== null) {
      statusLine.textContent =
        `Kestrel — kecepatan ${Math.round(currentShipSpeed(game.ship))}u/dtk` +
        ` • relik ${game.ship.relicsCollected}/6 • ${game.state.toUpperCase()}`;
    }
    requestAnimationFrame(gameLoopFrame);
  }
  requestAnimationFrame(gameLoopFrame);

  return {
    getGame: () => game,
    stop: () => detachControls(),
  };
}

// Boot otomatis saat halaman dimuat (dipanggil dari game/index.html).
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('lumen-drift-canvas');
    if (canvas !== null) startLumenDrift(canvas);
  });
}
