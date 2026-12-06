// Lumen Drift — render: bintang parallax 3 lapis, nebula, planet prosedural,
// kapal, asteroid, partikel, minimap, dan peta besar.
// Palet: luar angkasa #060a18, nebula ungu #6b4fa1 + teal #2a9d8f,
// HUD cyan #7df9ff. Semua digambar prosedural — tanpa gambar eksternal.

import { mulberry32, asteroidPositionAt, distanceBetween } from './world.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// --- Antrean label dunia: semua label (planet, stasiun, gerbang, relik,
// derelict) dikumpulkan selama satu frame, lalu digambar sekaligus di akhir
// drawWorldScene — supaya bisa di-clamp ke dalam viewport dan diselesaikan
// bila dua label bertumpuk (prioritas rendah digeser ke bawah, lalu
// disembunyikan bila tetap tidak ada ruang).
const LABEL_MARGIN = 8;
let labelQueue = [];

/** Kumpulkan satu label dunia; digambar nanti oleh flushLabels. */
function queueLabel(ctx, text, x, y, font, fillStyle, priority) {
  ctx.font = font;
  labelQueue.push({
    text, x, y, font, fillStyle, priority,
    width: ctx.measureText(text).width,
  });
}

/** Gambar semua label yang dikumpulkan: clamp ke viewport, selesaikan
 * tumpukan (prioritas tinggi menang), sembunyikan yang tak dapat tempat. */
function flushLabels(ctx) {
  const placed = [];
  const sorted = [...labelQueue].sort((a, b) => b.priority - a.priority);
  for (const label of sorted) {
    const fontSize = parseInt(/(\d+)px/.exec(label.font)?.[1] ?? '12', 10);
    const halfW = label.width / 2 + 2;
    let lx = Math.min(Math.max(label.x, LABEL_MARGIN + halfW), VIEW_WIDTH - LABEL_MARGIN - halfW);
    let ly = Math.min(Math.max(label.y, LABEL_MARGIN + fontSize), VIEW_HEIGHT - LABEL_MARGIN - 2);
    let box = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      // Kotak diberi bantalan 8 px: dua baris teks yang hanya berjarak
      // beberapa px sudah dihitung bertumpuk (kasus "Derelict Sable" vs
      // "RELIK ONDAR": jarak baseline 24 px, bantalan 4 px meleset 1 px).
      const candidate = { left: lx - halfW - 4, right: lx + halfW + 4, top: ly - fontSize - 8, bottom: ly + 11 };
      const hit = placed.some((p) => candidate.left < p.right && candidate.right > p.left && candidate.top < p.bottom && candidate.bottom > p.top);
      if (!hit) { box = candidate; break; }
      ly += fontSize + 6;
      if (ly > VIEW_HEIGHT - LABEL_MARGIN - 2) break;
    }
    if (!box) continue; // tidak ada ruang tanpa tumpukan: sembunyikan label ini
    placed.push(box);
    ctx.font = label.font;
    ctx.fillStyle = label.fillStyle;
    ctx.textAlign = 'center';
    ctx.fillText(label.text, lx, ly);
  }
  labelQueue = [];
}

// --- Bintang latar: tiga lapis parallax, posisi seeded di ubin 1600x1600.
const STAR_TILE = 1600;
const starLayers = [0.15, 0.35, 0.6].map((parallax, layerIndex) => {
  const rng = mulberry32(20261205 + layerIndex * 977);
  const count = 90 + layerIndex * 60;
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * STAR_TILE,
      y: rng() * STAR_TILE,
      radius: 0.5 + rng() * (0.7 + layerIndex * 0.6),
      brightness: 0.35 + rng() * 0.65,
      twinkleSpeed: 0.5 + rng() * 2,
      twinklePhase: rng() * Math.PI * 2,
    });
  }
  return { parallax, stars };
});

// --- Gumpalan nebula ambient (di luar gerbang), parallax 0.4.
const ambientNebulas = [
  { x: 900, y: 900, radius: 900, color: '107, 79, 161' },
  { x: 5200, y: 1100, radius: 800, color: '42, 157, 143' },
  { x: 1400, y: 5200, radius: 850, color: '42, 157, 143' },
  { x: 4600, y: 5300, radius: 950, color: '107, 79, 161' },
];

function wrapCoordinate(value, size) {
  return ((value % size) + size) % size;
}

/** Langit: latar gelap + bintang 3 lapis + nebula lembut. */
export function drawStarfield(ctx, cameraX, cameraY, missionTimeSeconds) {
  ctx.fillStyle = '#060a18';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Nebula ambient (parallax 0.4, di belakang bintang).
  for (const nebula of ambientNebulas) {
    const screenX = nebula.x - cameraX * 0.4;
    const screenY = nebula.y - cameraY * 0.4;
    const gradient = ctx.createRadialGradient(
      screenX, screenY, 0, screenX, screenY, nebula.radius,
    );
    gradient.addColorStop(0, `rgba(${nebula.color}, 0.20)`);
    gradient.addColorStop(1, `rgba(${nebula.color}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(screenX - nebula.radius, screenY - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }

  // Tiga lapis bintang, masing-masing bergerak lebih lambat dari kamera.
  for (const layer of starLayers) {
    for (const star of layer.stars) {
      const screenX = wrapCoordinate(star.x - cameraX * layer.parallax, STAR_TILE);
      const screenY = wrapCoordinate(star.y - cameraY * layer.parallax, STAR_TILE);
      if (screenX > VIEW_WIDTH || screenY > VIEW_HEIGHT) continue;
      const twinkle = 0.75 + 0.25 * Math.sin(missionTimeSeconds * star.twinkleSpeed + star.twinklePhase);
      ctx.globalAlpha = star.brightness * twinkle;
      ctx.fillStyle = '#dfe9ff';
      ctx.beginPath();
      ctx.arc(screenX, screenY, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Gerbang nebula: kabut ungu berdenyut dengan cincin gerbang. */
export function drawNebulaGate(ctx, gate, cameraX, cameraY, missionTimeSeconds) {
  const screenX = gate.centerX - cameraX;
  const screenY = gate.centerY - cameraY;
  if (
    screenX < -gate.radius - 100 || screenX > VIEW_WIDTH + gate.radius + 100 ||
    screenY < -gate.radius - 100 || screenY > VIEW_HEIGHT + gate.radius + 100
  ) {
    return;
  }
  const pulse = 0.5 + 0.1 * Math.sin(missionTimeSeconds * 0.7);
  const gradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, gate.radius);
  gradient.addColorStop(0, `rgba(107, 79, 161, ${pulse})`);
  gradient.addColorStop(0.6, 'rgba(107, 79, 161, 0.28)');
  gradient.addColorStop(1, 'rgba(107, 79, 161, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(screenX, screenY, gate.radius, 0, Math.PI * 2);
  ctx.fill();
  // Cincin gerbang + titik-titik teal.
  ctx.strokeStyle = 'rgba(42, 157, 143, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(screenX, screenY, gate.radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a9d8f';
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + missionTimeSeconds * 0.05;
    ctx.beginPath();
    ctx.arc(
      screenX + Math.cos(angle) * gate.radius * 0.82,
      screenY + Math.sin(angle) * gate.radius * 0.82,
      4, 0, Math.PI * 2,
    );
    ctx.fill();
  }
  queueLabel(ctx, 'GERBANG NEBULA', screenX, screenY - gate.radius - 12, 'bold 15px monospace', '#e8ddff', 45);
}

/** Satu planet: badan bergradasi + atmosfer glow + permukaan prosedural. */
export function drawPlanet(ctx, planet, cameraX, cameraY, missionTimeSeconds) {
  const screenX = planet.x - cameraX;
  const screenY = planet.y - cameraY;
  if (
    screenX < -planet.radius - 80 || screenX > VIEW_WIDTH + planet.radius + 80 ||
    screenY < -planet.radius - 80 || screenY > VIEW_HEIGHT + planet.radius + 80
  ) {
    return;
  }
  // Atmosfer glow.
  const glow = ctx.createRadialGradient(
    screenX, screenY, planet.radius * 0.9, screenX, screenY, planet.radius * 1.35,
  );
  glow.addColorStop(0, planet.atmosphere + '55');
  glow.addColorStop(1, planet.atmosphere + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(screenX, screenY, planet.radius * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Badan planet.
  const body = ctx.createRadialGradient(
    screenX - planet.radius * 0.35, screenY - planet.radius * 0.35, planet.radius * 0.1,
    screenX, screenY, planet.radius,
  );
  body.addColorStop(0, planet.lightColor);
  body.addColorStop(0.55, planet.baseColor);
  body.addColorStop(1, planet.darkColor);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(screenX, screenY, planet.radius, 0, Math.PI * 2);
  ctx.fill();

  // Permukaan prosedural (kawah / danau / garis awan), dipotong lingkaran planet.
  ctx.save();
  ctx.beginPath();
  ctx.arc(screenX, screenY, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  for (const feature of planet.surfaceFeatures) {
    const featureX = screenX + Math.cos(feature.angle) * feature.distance * planet.radius;
    const featureY = screenY + Math.sin(feature.angle) * feature.distance * planet.radius;
    const featureRadius = feature.size * planet.radius;
    if (feature.kind === 'crater') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.arc(featureX, featureY, featureRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(featureX, featureY, featureRadius, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
    } else if (feature.kind === 'lake') {
      ctx.fillStyle = 'rgba(120, 200, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(featureX, featureY, featureRadius * 1.4, featureRadius * 0.8, feature.angle, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.lineWidth = featureRadius * 0.35;
      ctx.beginPath();
      ctx.arc(screenX, screenY, feature.distance * planet.radius, feature.angle, feature.angle + 1.1);
      ctx.stroke();
    }
  }
  // Bayangan malam di sisi kanan bawah.
  const night = ctx.createRadialGradient(
    screenX + planet.radius * 0.7, screenY + planet.radius * 0.7, planet.radius * 0.2,
    screenX + planet.radius * 0.4, screenY + planet.radius * 0.4, planet.radius * 1.3,
  );
  night.addColorStop(0, 'rgba(2, 4, 12, 0.45)');
  night.addColorStop(1, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = night;
  ctx.fillRect(screenX - planet.radius, screenY - planet.radius, planet.radius * 2, planet.radius * 2);
  ctx.restore();

  // Label nama + jenis planet (digambar lewat antrean: di-clamp & anti-tumpuk).
  queueLabel(ctx, planet.name.toUpperCase(), screenX, screenY - planet.radius - 18, 'bold 14px monospace', '#e8f6ff', 50);
  queueLabel(ctx, planet.kind, screenX, screenY + planet.radius + 20, '12px monospace', 'rgba(232, 246, 255, 0.65)', 40);
}

/** Satu stasiun: cincin + tiang + lampu berkedip. */
export function drawStation(ctx, station, cameraX, cameraY, missionTimeSeconds) {
  const screenX = station.x - cameraX;
  const screenY = station.y - cameraY;
  if (screenX < -120 || screenX > VIEW_WIDTH + 120 || screenY < -120 || screenY > VIEW_HEIGHT + 120) return;
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(screenX, screenY, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screenX, screenY, station.radius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + missionTimeSeconds * 0.1;
    ctx.beginPath();
    ctx.moveTo(screenX + Math.cos(angle) * station.radius * 0.55, screenY + Math.sin(angle) * station.radius * 0.55);
    ctx.lineTo(screenX + Math.cos(angle) * station.radius, screenY + Math.sin(angle) * station.radius);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(missionTimeSeconds * 3);
  ctx.fillStyle = `rgba(255, 214, 90, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(screenX, screenY, 5, 0, Math.PI * 2);
  ctx.fill();
  queueLabel(ctx, station.name.toUpperCase(), screenX, screenY - station.radius - 12, 'bold 13px monospace', '#e8f6ff', 50);
  queueLabel(ctx, 'DOCK [E]', screenX, screenY + station.radius + 18, '11px monospace', 'rgba(125, 249, 255, 0.8)', 40);
}

/** Satu asteroid: poligon abu-abu berotasi dengan kawah kecil. */
export function drawAsteroid(ctx, asteroid, cameraX, cameraY, missionTimeSeconds) {
  const pos = asteroidPositionAt(asteroid, missionTimeSeconds);
  const screenX = pos.x - cameraX;
  const screenY = pos.y - cameraY;
  if (screenX < -60 || screenX > VIEW_WIDTH + 60 || screenY < -60 || screenY > VIEW_HEIGHT + 60) return;
  const rotation = asteroid.rotation + asteroid.rotationSpeed * missionTimeSeconds;
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(rotation);
  ctx.fillStyle = '#8a8f98';
  ctx.strokeStyle = '#5c6068';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < asteroid.vertices.length; i++) {
    const angle = (i / asteroid.vertices.length) * Math.PI * 2;
    const radius = asteroid.size * asteroid.vertices[i];
    if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(-asteroid.size * 0.25, -asteroid.size * 0.1, asteroid.size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Satu relik: berlian emas berdenyut dengan cahaya. */
export function drawRelic(ctx, relic, cameraX, cameraY, missionTimeSeconds, showLabel = true) {
  if (relic.collected) return;
  const screenX = relic.x - cameraX;
  const screenY = relic.y - cameraY;
  if (screenX < -80 || screenX > VIEW_WIDTH + 80 || screenY < -80 || screenY > VIEW_HEIGHT + 80) return;
  const pulse = 0.7 + 0.3 * Math.sin(missionTimeSeconds * 2.4);
  const glow = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, 46 * pulse);
  glow.addColorStop(0, 'rgba(255, 214, 90, 0.55)');
  glow.addColorStop(1, 'rgba(255, 214, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(screenX, screenY, 46 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(Math.PI / 4 + Math.sin(missionTimeSeconds * 0.8) * 0.15);
  ctx.fillStyle = '#ffd65a';
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  const half = 13;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(half, 0);
  ctx.lineTo(0, half);
  ctx.lineTo(-half, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (showLabel) queueLabel(ctx, relic.name.toUpperCase(), screenX, screenY - 34, 'bold 12px monospace', '#ffe9a8', 60);
}

/** Satu derelict: rongsokan gelap dengan lampu darurat berkedip. */
export function drawDerelict(ctx, derelict, cameraX, cameraY, missionTimeSeconds, showLabel = true) {
  if (derelict.salvaged) return;
  const screenX = derelict.x - cameraX;
  const screenY = derelict.y - cameraY;
  if (screenX < -80 || screenX > VIEW_WIDTH + 80 || screenY < -80 || screenY > VIEW_HEIGHT + 80) return;
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(derelict.id * 0.7);
  ctx.fillStyle = '#3a3f47';
  ctx.strokeStyle = '#6b7078';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-22, -8);
  ctx.lineTo(18, -10);
  ctx.lineTo(26, 0);
  ctx.lineTo(10, 9);
  ctx.lineTo(-18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#8a8f98';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-14, -20);
  ctx.moveTo(6, -9);
  ctx.lineTo(12, -22);
  ctx.stroke();
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(missionTimeSeconds * 2 + derelict.id);
  ctx.fillStyle = `rgba(255, 90, 90, ${0.35 + 0.65 * blink})`;
  ctx.beginPath();
  ctx.arc(screenX + 8, screenY - 4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (showLabel) queueLabel(ctx, derelict.name, screenX, screenY - 30, '11px monospace', '#c8ccd4', 30);
}

/** Kapal Kestrel: badan ramping + sayap salvage + lampu navigasi. */
export function drawShip(ctx, ship, cameraX, cameraY, missionTimeSeconds) {
  const screenX = ship.x - cameraX;
  const screenY = ship.y - cameraY;
  const blink = 0.5 + 0.5 * Math.sin(missionTimeSeconds * 4);
  ctx.save();
  ctx.translate(screenX, screenY);
  // Api mesin saat thrust.
  if (ship.thrusting) {
    const flameLength = 22 + Math.random() * 14;
    const flame = ctx.createLinearGradient(0, 0, -flameLength, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.7)');
    flame.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-flameLength, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.angle + Math.PI / 2);
  // Sayap salvage.
  ctx.fillStyle = '#5b7a99';
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(-26, 12);
  ctx.lineTo(-22, 16);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 2);
  ctx.lineTo(26, 12);
  ctx.lineTo(22, 16);
  ctx.lineTo(4, 8);
  ctx.closePath();
  ctx.fill();
  // Badan ramping.
  ctx.fillStyle = ship.invulnerableUntil > missionTimeSeconds && Math.floor(missionTimeSeconds * 12) % 2 === 0
    ? 'rgba(200, 220, 240, 0.45)'
    : '#d7e4f0';
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(7, 6);
  ctx.lineTo(4, 12);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Kokpit.
  ctx.fillStyle = '#123a5c';
  ctx.beginPath();
  ctx.ellipse(0, -6, 3.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lampu navigasi: merah kiri, hijau kanan.
  ctx.fillStyle = `rgba(255, 70, 70, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(-24, 14, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(90, 255, 140, ${0.4 + 0.6 * (1 - blink)})`;
  ctx.beginPath();
  ctx.arc(24, 14, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Partikel: asap mesin, percikan tabrakan, ledakan emas relik. */
export function drawParticles(ctx, particles, cameraX, cameraY) {
  for (const particle of particles) {
    const screenX = particle.x - cameraX;
    const screenY = particle.y - cameraY;
    if (screenX < -20 || screenX > VIEW_WIDTH + 20 || screenY < -20 || screenY > VIEW_HEIGHT + 20) continue;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(screenX, screenY, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Seluruh dunia dalam satu frame (dipakai saat play, pause, dan title).
 * showSmallLabels = false di layar title agar label relik/derelict
 * tidak menembus overlay judul. */
export function drawWorldScene(ctx, game, showSmallLabels = true) {
  const { world, ship, cameraX, cameraY, missionTimeSeconds, particles } = game;
  labelQueue = [];
  drawStarfield(ctx, cameraX, cameraY, missionTimeSeconds);
  drawNebulaGate(ctx, world.nebulaGate, cameraX, cameraY, missionTimeSeconds);
  for (const planet of world.planets) drawPlanet(ctx, planet, cameraX, cameraY, missionTimeSeconds);
  for (const station of world.stations) drawStation(ctx, station, cameraX, cameraY, missionTimeSeconds);
  for (const asteroid of world.asteroids) drawAsteroid(ctx, asteroid, cameraX, cameraY, missionTimeSeconds);
  // Relik + derelict hanya digambar saat bermain (di layar title mereka
  // disembunyikan agar tidak menembus overlay judul).
  if (showSmallLabels) {
    for (const derelict of world.derelicts) drawDerelict(ctx, derelict, cameraX, cameraY, missionTimeSeconds, true);
    for (const relic of world.relics) drawRelic(ctx, relic, cameraX, cameraY, missionTimeSeconds, true);
  }
  drawParticles(ctx, particles, cameraX, cameraY);
  drawShip(ctx, ship, cameraX, cameraY, missionTimeSeconds);
  flushLabels(ctx);
}

/** Minimap sektor di kanvas kecil pojok kanan bawah (200x200, selalu utuh). */
export function drawMinimap(miniCtx, game) {
  const { world, ship } = game;
  const size = 200;
  const scale = size / world.size;
  miniCtx.clearRect(0, 0, size, size);
  miniCtx.fillStyle = 'rgba(4, 10, 24, 0.85)';
  miniCtx.fillRect(0, 0, size, size);
  // Sabuk asteroid sebagai cincin samar.
  miniCtx.strokeStyle = 'rgba(138, 143, 152, 0.5)';
  miniCtx.lineWidth = 1;
  for (const belt of world.belts) {
    miniCtx.beginPath();
    miniCtx.arc(belt.centerX * scale, belt.centerY * scale, belt.radius * scale, 0, Math.PI * 2);
    miniCtx.stroke();
  }
  // Gerbang nebula.
  miniCtx.strokeStyle = 'rgba(107, 79, 161, 0.9)';
  miniCtx.beginPath();
  miniCtx.arc(
    world.nebulaGate.centerX * scale, world.nebulaGate.centerY * scale,
    world.nebulaGate.radius * scale, 0, Math.PI * 2,
  );
  miniCtx.stroke();
  // Planet.
  for (const planet of world.planets) {
    miniCtx.fillStyle = planet.baseColor;
    miniCtx.beginPath();
    miniCtx.arc(planet.x * scale, planet.y * scale, Math.max(3, planet.radius * scale), 0, Math.PI * 2);
    miniCtx.fill();
  }
  // Stasiun (kotak cyan).
  miniCtx.fillStyle = '#7df9ff';
  for (const station of world.stations) {
    miniCtx.fillRect(station.x * scale - 3, station.y * scale - 3, 6, 6);
  }
  // Derelict belum di-salvage (titik abu-abu kecil).
  miniCtx.fillStyle = '#9aa0a8';
  for (const derelict of world.derelicts) {
    if (!derelict.salvaged) {
      miniCtx.fillRect(derelict.x * scale - 1, derelict.y * scale - 1, 2, 2);
    }
  }
  // Relik belum dikumpulkan (titik emas).
  for (const relic of world.relics) {
    if (!relic.collected) {
      miniCtx.fillStyle = '#ffd65a';
      miniCtx.beginPath();
      miniCtx.arc(relic.x * scale, relic.y * scale, 3.5, 0, Math.PI * 2);
      miniCtx.fill();
    }
  }
  // Kapal: segitiga putih menghadap arah terbang.
  miniCtx.save();
  miniCtx.translate(ship.x * scale, ship.y * scale);
  miniCtx.rotate(ship.angle + Math.PI / 2);
  miniCtx.fillStyle = '#ffffff';
  miniCtx.beginPath();
  miniCtx.moveTo(0, -6);
  miniCtx.lineTo(4.5, 5);
  miniCtx.lineTo(-4.5, 5);
  miniCtx.closePath();
  miniCtx.fill();
  miniCtx.restore();
  // Bingkai pandang kamera.
  miniCtx.strokeStyle = 'rgba(125, 249, 255, 0.35)';
  miniCtx.strokeRect(
    (game.cameraX * scale) | 0,
    (game.cameraY * scale) | 0,
    Math.ceil(VIEW_WIDTH * scale),
    Math.ceil(VIEW_HEIGHT * scale),
  );
}

/** Peta besar (tombol M): seluruh sektor dengan label, di atas layar. */
export function drawBigMap(ctx, game) {
  const { world, ship } = game;
  ctx.fillStyle = 'rgba(3, 6, 16, 0.92)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const mapSize = 560;
  const offsetX = (VIEW_WIDTH - mapSize) / 2;
  const offsetY = (VIEW_HEIGHT - mapSize) / 2;
  const scale = mapSize / world.size;
  ctx.strokeStyle = 'rgba(125, 249, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(offsetX, offsetY, mapSize, mapSize);
  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PETA SEKTOR LUMEN — tekan M untuk menutup', VIEW_WIDTH / 2, offsetY - 16);

  const toMapX = (x) => offsetX + x * scale;
  const toMapY = (y) => offsetY + y * scale;

  ctx.strokeStyle = 'rgba(138, 143, 152, 0.6)';
  for (const belt of world.belts) {
    ctx.beginPath();
    ctx.arc(toMapX(belt.centerX), toMapY(belt.centerY), belt.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(107, 79, 161, 0.9)';
  ctx.beginPath();
  ctx.arc(toMapX(world.nebulaGate.centerX), toMapY(world.nebulaGate.centerY), world.nebulaGate.radius * scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'left';
  for (const planet of world.planets) {
    ctx.fillStyle = planet.baseColor;
    ctx.beginPath();
    ctx.arc(toMapX(planet.x), toMapY(planet.y), Math.max(5, planet.radius * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '12px monospace';
    ctx.fillText(`${planet.name} (${planet.kind})`, toMapX(planet.x) + 10, toMapY(planet.y) + 4);
  }
  for (const station of world.stations) {
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(toMapX(station.x) - 4, toMapY(station.y) - 4, 8, 8);
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '12px monospace';
    ctx.fillText(station.name, toMapX(station.x) + 10, toMapY(station.y) + 4);
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.arc(toMapX(relic.x), toMapY(relic.y), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '12px monospace';
    ctx.fillText(relic.name, toMapX(relic.x) + 9, toMapY(relic.y) + 4);
  }
  for (const derelict of world.derelicts) {
    if (derelict.salvaged) continue;
    ctx.fillStyle = '#9aa0a8';
    ctx.fillRect(toMapX(derelict.x) - 2, toMapY(derelict.y) - 2, 4, 4);
  }
  // Kapal.
  ctx.save();
  ctx.translate(toMapX(ship.x), toMapY(ship.y));
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(7, 8);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px monospace';
  ctx.fillText('KESTREL (kamu)', toMapX(ship.x) + 12, toMapY(ship.y) + 4);
}

/** Target scan di bawah kursor mouse (planet/stasiun/relik/derelict terdekat). */
export function findScanTarget(game, mouseWorldX, mouseWorldY) {
  const candidates = [];
  for (const planet of game.world.planets) {
    candidates.push({
      kind: 'Planet',
      name: planet.name,
      detail: planet.kind,
      x: planet.x,
      y: planet.y,
      radius: planet.radius,
    });
  }
  for (const station of game.world.stations) {
    candidates.push({
      kind: 'Stasiun',
      name: station.name,
      detail: 'Dock [E] — refuel + repair',
      x: station.x,
      y: station.y,
      radius: station.radius,
    });
  }
  for (const relic of game.world.relics) {
    if (relic.collected) continue;
    candidates.push({
      kind: 'Relik',
      name: relic.name,
      detail: relic.note,
      x: relic.x,
      y: relic.y,
      radius: relic.radius,
    });
  }
  for (const derelict of game.world.derelicts) {
    if (derelict.salvaged) continue;
    candidates.push({
      kind: 'Derelict',
      name: derelict.name,
      detail: derelict.flavor,
      x: derelict.x,
      y: derelict.y,
      radius: derelict.radius,
    });
  }
  let best = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const d = distanceBetween(mouseWorldX, mouseWorldY, candidate.x, candidate.y) - candidate.radius;
    if (d < 60 && d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  if (!best) return null;
  return {
    kind: best.kind,
    name: best.name,
    detail: best.detail,
    distance: Math.round(distanceBetween(game.ship.x, game.ship.y, best.x, best.y)),
  };
}
