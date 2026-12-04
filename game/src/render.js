/**
 * render.js — Semua gambar "Lumen Drift" di atas canvas 2D.
 *
 * Latar bintang 3 lapis parallax, nebula ungu/teal, planet prosedural
 * (kawah/lautan/garis awan) dengan atmosfer glow, kapal salvage Kestrel
 * bersiluet khas, asteroid berotasi, HUD cyan, minimap sektor, dan kompas
 * ke Relik Bintang terdekat.
 */

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const COLOR_DEEP_SPACE = '#060a18';
export const COLOR_HUD_CYAN = '#7df9ff';
export const COLOR_HUD_DIM = '#4fa8b8';
export const COLOR_PANEL = 'rgba(6, 16, 32, 0.72)';
export const COLOR_GOLD = '#ffd166';

const TITLE_FONT = '700 64px "Segoe UI", system-ui, sans-serif';
const HEADING_FONT = '700 20px "Segoe UI", system-ui, sans-serif';
const BODY_FONT = '15px "Segoe UI", system-ui, sans-serif';
const MONO_FONT = '13px "Consolas", "DejaVu Sans Mono", monospace';
const MONO_LARGE_FONT = 'bold 16px "Consolas", "DejaVu Sans Mono", monospace';

/** Kamera mengikuti kapal: pusat pandangan dunia + skala layar. */
export function createCamera() {
  return { x: 0, y: 0, scale: 1 };
}

export function updateCameraToFollowShip(camera, ship, canvasWidth, canvasHeight) {
  camera.scale = Math.min(canvasWidth / CANVAS_WIDTH, canvasHeight / CANVAS_HEIGHT);
  camera.x = ship.x;
  camera.y = ship.y;
}

/** Mengubah koordinat dunia menjadi koordinat layar. */
export function worldToScreen(camera, worldX, worldY, canvasWidth, canvasHeight) {
  return {
    x: (worldX - camera.x) * camera.scale + canvasWidth / 2,
    y: (worldY - camera.y) * camera.scale + canvasHeight / 2,
  };
}

/** Menghapus layar dan mengisi latar luar angkasa pekat. */
export function clearDeepSpaceBackground(ctx, canvasWidth, canvasHeight) {
  ctx.fillStyle = COLOR_DEEP_SPACE;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
}

/** Tiga lapis bintang dengan parallax berbeda + kerlip halus. */
export function drawStarfieldParallax(ctx, world, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  for (const layer of world.starLayers) {
    for (const star of layer.stars) {
      const offsetX = (star.x - camera.x * layer.depth) * camera.scale;
      const offsetY = (star.y - camera.y * layer.depth) * camera.scale;
      const screenX = ((offsetX % (canvasWidth + 80)) + canvasWidth + 80) % (canvasWidth + 80) - 40;
      const screenY = ((offsetY % (canvasHeight + 80)) + canvasHeight + 80) % (canvasHeight + 80) - 40;
      const twinkle = 0.75 + 0.25 * Math.sin(elapsedSeconds * 1.6 + star.twinklePhase);
      ctx.globalAlpha = star.brightness * twinkle;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(screenX, screenY, star.size * camera.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Awan nebula ungu + teal lembut, digambar sebagai lingkaran radial. */
export function drawNebulaClouds(ctx, world, camera, canvasWidth, canvasHeight) {
  for (const cloud of world.nebulae) {
    const screen = worldToScreen(camera, cloud.x, cloud.y, canvasWidth, canvasHeight);
    const radius = cloud.radius * camera.scale;
    if (screen.x < -radius || screen.x > canvasWidth + radius) continue;
    if (screen.y < -radius || screen.y > canvasHeight + radius) continue;
    const gradient = ctx.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius);
    gradient.addColorStop(0, hexToRgba(cloud.color, cloud.alpha));
    gradient.addColorStop(1, hexToRgba(cloud.color, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Satu planet: badan prosedural + atmosfer glow + garis terminator. */
export function drawPlanetWithAtmosphere(ctx, planet, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  const screen = worldToScreen(camera, planet.x, planet.y, canvasWidth, canvasHeight);
  const radius = planet.radius * camera.scale;
  if (screen.x < -radius - 80 || screen.x > canvasWidth + radius + 80) return;
  if (screen.y < -radius - 80 || screen.y > canvasHeight + radius + 80) return;

  // Glow atmosfer.
  const glow = ctx.createRadialGradient(screen.x, screen.y, radius * 0.9, screen.x, screen.y, radius * 1.35);
  glow.addColorStop(0, hexToRgba(planet.atmosphere, 0.35));
  glow.addColorStop(1, hexToRgba(planet.atmosphere, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Badan planet.
  const body = ctx.createRadialGradient(
    screen.x - radius * 0.35, screen.y - radius * 0.4, radius * 0.1,
    screen.x, screen.y, radius,
  );
  body.addColorStop(0, lightenHex(planet.color, 0.35));
  body.addColorStop(0.6, planet.color);
  body.addColorStop(1, darkenHex(planet.color, 0.45));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Permukaan prosedural sesuai jenis planet.
  ctx.save();
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  ctx.clip();
  drawPlanetSurfaceDetail(ctx, planet, screen, radius, elapsedSeconds);
  // Sisi gelap (terminator) — cahaya datang dari kiri atas.
  const shade = ctx.createLinearGradient(screen.x - radius, screen.y - radius, screen.x + radius, screen.y + radius);
  shade.addColorStop(0, 'rgba(4, 8, 20, 0)');
  shade.addColorStop(0.55, 'rgba(4, 8, 20, 0.05)');
  shade.addColorStop(1, 'rgba(4, 8, 20, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(screen.x - radius, screen.y - radius, radius * 2, radius * 2);
  ctx.restore();

  // Cincin atmosfer tipis.
  ctx.strokeStyle = hexToRgba(planet.atmosphere, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius + 1, 0, Math.PI * 2);
  ctx.stroke();

  // Label nama planet.
  drawBodyLabel(ctx, planet.name, screen.x, screen.y + radius + 20);
}

/** Detail permukaan prosedural: kawah, lautan, awan, lava, hutan. */
function drawPlanetSurfaceDetail(ctx, planet, screen, radius, elapsedSeconds) {
  const seed = hashStringToSeed(planet.name);
  const random = mulberry32Local(seed);
  if (planet.surface === 'craters' || planet.surface === 'ice') {
    for (let i = 0; i < 26; i++) {
      const angle = random() * Math.PI * 2;
      const distance = random() * radius * 0.85;
      const craterX = screen.x + Math.cos(angle) * distance;
      const craterY = screen.y + Math.sin(angle) * distance;
      const craterRadius = radius * (0.04 + random() * 0.09);
      ctx.fillStyle = 'rgba(10, 12, 24, 0.28)';
      ctx.beginPath();
      ctx.arc(craterX, craterY, craterRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(craterX, craterY, craterRadius, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (planet.surface === 'ocean') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(20, 60, 110, 0.35)';
      ctx.beginPath();
      ctx.ellipse(screen.x, screen.y - radius * 0.5 + i * radius * 0.28, radius * 0.95, radius * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(240, 244, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(screen.x - radius * 0.3, screen.y - radius * 0.55, radius * 0.35, radius * 0.08, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.surface === 'clouds' || planet.surface === 'forest') {
    const drift = Math.sin(elapsedSeconds * 0.08 + seed) * radius * 0.1;
    for (let i = 0; i < 7; i++) {
      const bandY = screen.y - radius * 0.7 + i * radius * 0.24;
      ctx.fillStyle = planet.surface === 'clouds' ? 'rgba(255, 244, 214, 0.22)' : 'rgba(30, 90, 55, 0.35)';
      ctx.beginPath();
      ctx.ellipse(screen.x + drift * (i % 2 === 0 ? 1 : -1), bandY, radius * (0.7 + random() * 0.3), radius * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.surface === 'lava') {
    for (let i = 0; i < 8; i++) {
      const angle = random() * Math.PI * 2;
      const distance = random() * radius * 0.8;
      ctx.strokeStyle = 'rgba(255, 190, 80, 0.75)';
      ctx.lineWidth = 2 + random() * 2;
      ctx.beginPath();
      ctx.moveTo(screen.x + Math.cos(angle) * distance, screen.y + Math.sin(angle) * distance);
      ctx.lineTo(screen.x + Math.cos(angle) * distance + (random() - 0.5) * radius * 0.5, screen.y + Math.sin(angle) * distance + (random() - 0.5) * radius * 0.4);
      ctx.stroke();
    }
  } else {
    // desert: garis bukit pasir melengkung.
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = 'rgba(120, 60, 20, 0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y - radius * 0.6 + i * radius * 0.3, radius * 1.1, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
}

/** Stasiun: badan heksagonal + dermaga + lampu, dengan cincin dock. */
export function drawSpaceStation(ctx, station, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  const screen = worldToScreen(camera, station.x, station.y, canvasWidth, canvasHeight);
  const radius = station.radius * camera.scale;

  ctx.strokeStyle = 'rgba(125, 249, 255, 0.25)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, station.dockRadius * camera.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(Math.sin(elapsedSeconds * 0.2) * 0.05);
  ctx.fillStyle = '#9aa7bd';
  ctx.strokeStyle = '#5a6a86';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Panel surya.
  ctx.fillStyle = '#2a4a7a';
  ctx.fillRect(-radius * 1.9, -radius * 0.22, radius * 0.9, radius * 0.44);
  ctx.fillRect(radius, -radius * 0.22, radius * 0.9, radius * 0.44);
  // Inti stasiun + lampu.
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawBodyLabel(ctx, station.name, screen.x, screen.y + radius * 2.1);
}

/** Relik Bintang: berlian emas berdenyut dengan cahaya. */
export function drawStarRelic(ctx, relic, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  if (relic.collected) return;
  const screen = worldToScreen(camera, relic.x, relic.y, canvasWidth, canvasHeight);
  const pulse = 1 + 0.18 * Math.sin(elapsedSeconds * 2.4 + relic.glowPhase);
  const radius = relic.radius * camera.scale * pulse;

  const glow = ctx.createRadialGradient(screen.x, screen.y, 0, screen.x, screen.y, radius * 3);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.5)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(elapsedSeconds * 0.5 + relic.glowPhase);
  ctx.fillStyle = COLOR_GOLD;
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(radius * 0.6, 0);
  ctx.lineTo(0, radius);
  ctx.lineTo(-radius * 0.6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawBodyLabel(ctx, relic.name, screen.x, screen.y + radius * 2.2, COLOR_GOLD);
}

/** Derelict: bangkai kapal abu-abu dengan lampu darurat redup. */
export function drawDerelictWreck(ctx, derelict, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  if (derelict.scanned) return;
  const screen = worldToScreen(camera, derelict.x, derelict.y, canvasWidth, canvasHeight);
  const radius = derelict.radius * camera.scale;
  const blink = 0.4 + 0.6 * Math.abs(Math.sin(elapsedSeconds * 1.2 + derelict.x));

  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(Math.sin(derelict.x) * 0.6);
  ctx.fillStyle = '#6a707c';
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius, -radius * 0.3);
  ctx.lineTo(radius * 0.6, -radius * 0.5);
  ctx.lineTo(radius, 0);
  ctx.lineTo(radius * 0.5, radius * 0.45);
  ctx.lineTo(-radius * 0.7, radius * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 80, 60, ${blink})`;
  ctx.beginPath();
  ctx.arc(radius * 0.3, -radius * 0.2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawBodyLabel(ctx, derelict.name, screen.x, screen.y + radius + 16, '#c8ccd8');
}

/** Asteroid abu-abu berotasi dengan garis bentuk seeded. */
export function drawAsteroidField(ctx, world, camera, canvasWidth, canvasHeight) {
  for (const asteroid of world.asteroids) {
    const screen = worldToScreen(camera, asteroid.x, asteroid.y, canvasWidth, canvasHeight);
    const radius = asteroid.radius * camera.scale;
    if (screen.x < -radius - 40 || screen.x > canvasWidth + radius + 40) continue;
    if (screen.y < -radius - 40 || screen.y > canvasHeight + radius + 40) continue;
    const gray = asteroid.shade;
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(asteroid.angle);
    ctx.fillStyle = `rgb(${gray}, ${gray + 4}, ${gray + 10})`;
    ctx.strokeStyle = 'rgba(20, 22, 34, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    asteroid.vertices.forEach((scale, index) => {
      const angle = (index / asteroid.vertices.length) * Math.PI * 2;
      const px = Math.cos(angle) * radius * scale;
      const py = Math.sin(angle) * radius * scale;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Kawah kecil di permukaan asteroid.
    ctx.fillStyle = 'rgba(15, 18, 30, 0.35)';
    ctx.beginPath();
    ctx.arc(-radius * 0.25, radius * 0.15, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Kapal Kestrel: badan ramping + sayap salvage + lampu navigasi.
 * Api thrust digambar saat kapal sedang mendorong.
 */
export function drawSalvageShip(ctx, ship, camera, canvasWidth, canvasHeight, elapsedSeconds) {
  const screen = worldToScreen(camera, ship.x, ship.y, canvasWidth, canvasHeight);
  const scale = camera.scale;
  ctx.save();
  ctx.translate(screen.x, screen.y);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Api thrust.
  if (ship.thrusting) {
    const flameLength = (18 + Math.random() * 10) * scale;
    const flame = ctx.createLinearGradient(0, 10 * scale, 0, 10 * scale + flameLength);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6 * scale, 10 * scale);
    ctx.lineTo(0, 10 * scale + flameLength);
    ctx.lineTo(6 * scale, 10 * scale);
    ctx.closePath();
    ctx.fill();
  }

  // Sayap salvage.
  ctx.fillStyle = '#3d5a80';
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8 * scale, -2 * scale);
  ctx.lineTo(-26 * scale, 10 * scale);
  ctx.lineTo(-20 * scale, 14 * scale);
  ctx.lineTo(-6 * scale, 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8 * scale, -2 * scale);
  ctx.lineTo(26 * scale, 10 * scale);
  ctx.lineTo(20 * scale, 14 * scale);
  ctx.lineTo(6 * scale, 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Badan ramping.
  const hullGradient = ctx.createLinearGradient(-8 * scale, 0, 8 * scale, 0);
  hullGradient.addColorStop(0, '#8fa3c0');
  hullGradient.addColorStop(0.5, '#e8eef7');
  hullGradient.addColorStop(1, '#8fa3c0');
  ctx.fillStyle = hullGradient;
  ctx.beginPath();
  ctx.moveTo(0, -20 * scale);
  ctx.lineTo(7 * scale, -4 * scale);
  ctx.lineTo(8 * scale, 10 * scale);
  ctx.lineTo(0, 14 * scale);
  ctx.lineTo(-8 * scale, 10 * scale);
  ctx.lineTo(-7 * scale, -4 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a3a55';
  ctx.stroke();

  // Kokpit.
  ctx.fillStyle = '#123a5c';
  ctx.beginPath();
  ctx.ellipse(0, -8 * scale, 3.5 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lampu navigasi: merah kiri, hijau kanan, putih berkedip di ekor.
  const blink = Math.sin(elapsedSeconds * 4) > 0;
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-26 * scale, 11 * scale, 2.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4dff88';
  ctx.beginPath();
  ctx.arc(26 * scale, 11 * scale, 2.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 14 * scale, 2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Label kecil di bawah benda langit. */
function drawBodyLabel(ctx, text, x, y, color = '#dfe9ff') {
  ctx.font = MONO_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
  const width = ctx.measureText(text).width;
  ctx.fillRect(x - width / 2 - 5, y - 2, width + 10, 17);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** Panel HUD: fuel gauge, hull bar, relik, kredit, jam misi, kecepatan. */
export function drawHudPanels(ctx, game, canvasWidth, canvasHeight) {
  const { ship, missionTimeSeconds } = game;
  const panelX = 16;
  const panelY = 14;
  const panelWidth = 300;
  const panelHeight = 132;

  ctx.fillStyle = COLOR_PANEL;
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, panelX, panelY, panelWidth, panelHeight, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = HEADING_FONT;
  ctx.fillText('KESTREL // SEKTOR LUMEN', panelX + 14, panelY + 10);

  drawResourceBar(ctx, 'FUEL', ship.fuel, 100, panelX + 14, panelY + 42, panelWidth - 28, '#ffb347', ship.fuel < 25);
  drawResourceBar(ctx, 'HULL', ship.hull, 100, panelX + 14, panelY + 70, panelWidth - 28, '#7df9ff', ship.hull < 30);

  ctx.font = MONO_LARGE_FONT;
  ctx.fillStyle = '#e8f6ff';
  const relicsText = `RELIK  ${ship.relicsCollected}/6`;
  const creditsText = `KREDIT  ${ship.credits}`;
  const timeText = `T+${formatMissionTime(missionTimeSeconds)}`;
  ctx.fillText(relicsText, panelX + 14, panelY + 100);
  ctx.fillText(creditsText, panelX + 120, panelY + 100);
  ctx.fillText(timeText, panelX + 228, panelY + 100);

  // Peringatan fuel rendah.
  if (ship.fuel < 25 && ship.fuel > 0) {
    ctx.fillStyle = Math.sin(game.elapsedSeconds * 6) > 0 ? '#ff6b5e' : '#ffb347';
    ctx.font = 'bold 14px "Consolas", "DejaVu Sans Mono", monospace';
    ctx.fillText('! FUEL RENDAH — CARI STASIUN !', panelX + 14, panelY + panelHeight + 8);
  }
  if (ship.fuel <= 0) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 14px "Consolas", "DejaVu Sans Mono", monospace';
    ctx.fillText('! FUEL HABIS — KAPAL MELAYANG !', panelX + 14, panelY + panelHeight + 8);
  }
}

function drawResourceBar(ctx, label, value, max, x, y, width, color, alert) {
  const barHeight = 12;
  ctx.font = MONO_FONT;
  ctx.fillStyle = alert ? '#ff6b5e' : COLOR_HUD_DIM;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x, y - 1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  roundRect(ctx, x + 52, y, width - 52, barHeight, 4);
  ctx.fill();
  const fillWidth = Math.max(0, (value / max) * (width - 52));
  ctx.fillStyle = color;
  roundRect(ctx, x + 52, y, fillWidth, barHeight, 4);
  ctx.fill();
  ctx.fillStyle = '#e8f6ff';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(value)}`, x + width, y - 1);
  ctx.textAlign = 'left';
}

export function formatMissionTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Panel log penemuan di sisi kanan layar. */
export function drawDiscoveryLogPanel(ctx, game, canvasWidth, canvasHeight) {
  const panelWidth = 320;
  const panelHeight = 168;
  const panelX = canvasWidth - panelWidth - 16;
  const panelY = 14;

  ctx.fillStyle = COLOR_PANEL;
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, panelX, panelY, panelWidth, panelHeight, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = HEADING_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('LOG PENEMUAN', panelX + 14, panelY + 10);

  ctx.font = MONO_FONT;
  const visibleLog = game.discoveryLog.slice(-6);
  if (visibleLog.length === 0) {
    ctx.fillStyle = COLOR_HUD_DIM;
    ctx.fillText('Belum ada penemuan. Terbanglah', panelX + 14, panelY + 40);
    ctx.fillText('dan scan benda langit dengan mouse.', panelX + 14, panelY + 58);
  } else {
    visibleLog.forEach((line, index) => {
      ctx.fillStyle = line.includes('RELIK') ? COLOR_GOLD : '#cfe8ef';
      ctx.fillText(wrapLogLine(line, 44), panelX + 14, panelY + 38 + index * 20);
    });
  }
}

function wrapLogLine(line, maxChars) {
  return line.length > maxChars ? `${line.slice(0, maxChars - 1)}…` : line;
}

/** Minimap sektor di pojok kanan bawah + kompas ke relik terdekat. */
export function drawSectorMinimap(ctx, world, ship, canvasWidth, canvasHeight) {
  const mapWidth = 220;
  const mapHeight = 145;
  const mapX = canvasWidth - mapWidth - 16;
  const mapY = canvasHeight - mapHeight - 16;
  const scaleX = mapWidth / world.width;
  const scaleY = mapHeight / world.height;

  ctx.fillStyle = COLOR_PANEL;
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, mapX, mapY, mapWidth, mapHeight, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = 'bold 12px "Consolas", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('MINIMAP — SEKTOR LUMEN', mapX + 10, mapY + 7);

  const plotX = (x) => mapX + x * scaleX;
  const plotY = (y) => mapY + 22 + y * scaleY * ((mapHeight - 30) / mapHeight);

  for (const planet of world.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(plotX(planet.x), plotY(planet.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const station of world.stations) {
    ctx.fillStyle = COLOR_HUD_CYAN;
    ctx.fillRect(plotX(station.x) - 3, plotY(station.y) - 3, 6, 6);
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    ctx.fillStyle = COLOR_GOLD;
    ctx.beginPath();
    ctx.arc(plotX(relic.x), plotY(relic.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Kapal: segitiga putih berputar sesuai arah.
  ctx.save();
  ctx.translate(plotX(ship.x), plotY(ship.y));
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Kompas relik: panah emas di tepi layar ke arah relik terdekat. */
export function drawNearestRelicCompass(ctx, nearestRelic, ship, canvasWidth, canvasHeight) {
  if (nearestRelic === null) {
    ctx.fillStyle = COLOR_GOLD;
    ctx.font = MONO_LARGE_FONT;
    ctx.textAlign = 'center';
    ctx.fillText('SEMUA RELIK DITEMUKAN', canvasWidth / 2, 24);
    return;
  }
  const { relic, distance } = nearestRelic;
  const angle = Math.atan2(relic.y - ship.y, relic.x - ship.x);
  const centerX = canvasWidth / 2;
  const centerY = 34;
  const radius = 46;
  const edgeX = centerX + Math.cos(angle) * radius;
  const edgeY = centerY + Math.sin(angle) * radius * 0.5;

  ctx.fillStyle = COLOR_PANEL;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, centerX - 150, 10, 300, 44, 8);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(edgeX, centerY + 8);
  ctx.rotate(angle);
  ctx.fillStyle = COLOR_GOLD;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = COLOR_GOLD;
  ctx.font = MONO_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${relic.name} — ${Math.round(distance)}u`, centerX - 78, centerY + 8);
}

/** Info scan mouse: nama + jarak benda yang di-hover. */
export function drawMouseScanReadout(ctx, input, canvasWidth, canvasHeight) {
  if (input.hoveredBody === null) return;
  const body = input.hoveredBody;
  const boxWidth = 300;
  const boxX = Math.min(Math.max(input.mouseX + 18, 12), canvasWidth - boxWidth - 12);
  const boxY = Math.min(Math.max(input.mouseY + 18, 12), canvasHeight - 96);
  ctx.fillStyle = COLOR_PANEL;
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, boxX, boxY, boxWidth, 78, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = HEADING_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`SCAN: ${body.name}`, boxX + 12, boxY + 8);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = MONO_FONT;
  ctx.fillText(`Jarak: ${Math.round(input.hoveredDistance)}u`, boxX + 12, boxY + 34);
  if (body.description) {
    ctx.fillStyle = '#cfe8ef';
    ctx.fillText(wrapLogLine(body.description, 38), boxX + 12, boxY + 54);
  }
}

/** Pesan dock / interaksi singkat di bawah tengah layar. */
export function drawDockMessage(ctx, message, canvasWidth, canvasHeight) {
  if (!message) return;
  ctx.font = MONO_LARGE_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const width = ctx.measureText(message).width;
  ctx.fillStyle = COLOR_PANEL;
  roundRect(ctx, canvasWidth / 2 - width / 2 - 14, canvasHeight - 96, width + 28, 30, 6);
  ctx.fill();
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.fillText(message, canvasWidth / 2, canvasHeight - 88);
}

/** Layar judul: nama game + "Tekan ENTER untuk terbang" + kontrol + tujuan. */
export function drawTitleScreen(ctx, canvasWidth, canvasHeight, elapsedSeconds) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const pulse = 0.65 + 0.35 * Math.sin(elapsedSeconds * 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = TITLE_FONT;
  ctx.fillText('LUMEN DRIFT', canvasWidth / 2, 150);

  ctx.fillStyle = COLOR_GOLD;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Enam Relik Bintang hilang di Sektor Lumen. Temukan semuanya.', canvasWidth / 2, 240);

  ctx.fillStyle = `rgba(232, 246, 255, ${pulse})`;
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('— TEKAN ENTER UNTUK TERBANG —', canvasWidth / 2, 300);

  ctx.fillStyle = '#cfe8ef';
  ctx.font = BODY_FONT;
  const lines = [
    'W / ↑ — dorong (membakar FUEL)      S / ↓ — rem',
    'A D / ← → — putar kapal              E — dock di stasiun',
    'Mouse — scan planet & benda langit   M — peta besar',
    'R — restart                          Esc — jeda',
    '',
    'Fuel adalah keputusan: dorong hemat, melayang gratis,',
    'mampir stasiun untuk isi ulang. Tabrakan asteroid merusak hull.',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, canvasWidth / 2, 380 + index * 26);
  });
}

/** Overlay jeda sederhana. */
export function drawPauseOverlay(ctx, canvasWidth, canvasHeight) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = TITLE_FONT;
  ctx.fillText('JEDA', canvasWidth / 2, 280);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = BODY_FONT;
  ctx.fillText('Tekan Esc untuk lanjut  •  R untuk restart', canvasWidth / 2, 370);
}

/** Layar menang / kalah (stub tahap 1 — isi penuh di tahap 2). */
export function drawEndScreen(ctx, title, subtitle, canvasWidth, canvasHeight) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.7)';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR_GOLD;
  ctx.font = TITLE_FONT;
  ctx.fillText(title, canvasWidth / 2, 260);
  ctx.fillStyle = '#e8f6ff';
  ctx.font = BODY_FONT;
  ctx.fillText(subtitle, canvasWidth / 2, 350);
  ctx.fillStyle = COLOR_HUD_CYAN;
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Tekan R untuk terbang lagi', canvasWidth / 2, 410);
}

// ---------------------------------------------------------------- utilitas

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lightenHex(hex, amount) {
  const clean = hex.replace('#', '');
  const r = Math.min(255, parseInt(clean.slice(0, 2), 16) + 255 * amount);
  const g = Math.min(255, parseInt(clean.slice(2, 4), 16) + 255 * amount);
  const b = Math.min(255, parseInt(clean.slice(4, 6), 16) + 255 * amount);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function darkenHex(hex, amount) {
  const clean = hex.replace('#', '');
  const r = Math.max(0, parseInt(clean.slice(0, 2), 16) * (1 - amount));
  const g = Math.max(0, parseInt(clean.slice(2, 4), 16) * (1 - amount));
  const b = Math.max(0, parseInt(clean.slice(4, 6), 16) * (1 - amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function hashStringToSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32Local(seed) {
  let state = seed >>> 0;
  return function nextLocalRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}
