// render.js — all drawing for Lumen Drift: layered stars, nebulae, planets
// with procedural texture, the Kestrel, asteroids, relics, HUD compass and
// the sector minimap. Pure canvas 2D, no assets.

import { WORLD_SIZE, distance, nearestRelic } from './world.js';

export const MINIMAP_SIZE = 176;

/** Camera follows the ship, clamped to the sector bounds. */
export function computeCamera(ship, viewW, viewH) {
  return {
    x: Math.max(0, Math.min(WORLD_SIZE - viewW, ship.x - viewW / 2)),
    y: Math.max(0, Math.min(WORLD_SIZE - viewH, ship.y - viewH / 2)),
  };
}

function drawStars(ctx, world, camera, viewW, viewH, time) {
  for (const star of world.stars) {
    const parallax = [0.25, 0.5, 0.85][star.layer];
    const sx = star.x * parallax - camera.x * parallax;
    const sy = star.y * parallax - camera.y * parallax;
    const wx = ((sx % (WORLD_SIZE * parallax)) + WORLD_SIZE * parallax) % (WORLD_SIZE * parallax);
    const wy = ((sy % (WORLD_SIZE * parallax)) + WORLD_SIZE * parallax) % (WORLD_SIZE * parallax);
    if (wx < -4 || wx > viewW + 4 || wy < -4 || wy > viewH + 4) continue;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = twinkle * (0.5 + star.layer * 0.25);
    ctx.fillStyle = star.warm ? '#ffd9a0' : '#cfe4ff';
    ctx.beginPath();
    ctx.arc(wx, wy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulas(ctx, world, camera, viewW, viewH) {
  for (const neb of world.nebulas) {
    const sx = neb.x - camera.x;
    const sy = neb.y - camera.y;
    if (sx < -neb.radius || sx > viewW + neb.radius || sy < -neb.radius || sy > viewH + neb.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.radius);
    g.addColorStop(0, hexToRgba(neb.color, neb.alpha));
    g.addColorStop(1, hexToRgba(neb.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, neb.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** drawPlanet: glowing atmosphere + procedural craters/seas/cloud bands. */
function drawPlanet(ctx, planet, camera, time) {
  const sx = planet.x - camera.x;
  const sy = planet.y - camera.y;
  const r = planet.radius;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 1.7);
  glow.addColorStop(0, hexToRgba(planet.glow, 0.28));
  glow.addColorStop(1, hexToRgba(planet.glow, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.7, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  body.addColorStop(0, lighten(planet.color, 0.35));
  body.addColorStop(0.55, planet.color);
  body.addColorStop(1, darken(planet.color, 0.45));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // Procedural texture: craters seeded by the planet's own hash.
  const seed = hashString(planet.name);
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 9; i++) {
    const cx = sx + (rnd() - 0.5) * r * 1.5;
    const cy = sy + (rnd() - 0.5) * r * 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.08 + rnd() * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = Math.max(2, r * 0.05);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const yy = sy - r * 0.5 + i * r * 0.45 + Math.sin(time * 0.2 + i) * 2;
    ctx.ellipse(sx, yy, r * 0.95, r * 0.12, 0.08 * (i - 1), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = hexToRgba(planet.glow, 0.8);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();

  drawBodyLabel(ctx, planet.name, sx, sy - r - 14, '#e8f4ff');
  if (planet.discovered) {
    ctx.fillStyle = '#7df9ff';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('✓ DITEMUKAN', sx, sy + r + 16);
  }
}

function drawBodyLabel(ctx, text, x, y, color) {
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,8,18,0.7)';
  const w = ctx.measureText(text).width + 12;
  ctx.fillRect(x - w / 2, y - 10, w, 16);
  ctx.fillStyle = color || '#e8f4ff';
  ctx.fillText(text, x, y + 2);
}

function drawStation(ctx, station, camera, time) {
  const sx = station.x - camera.x;
  const sy = station.y - camera.y;
  const r = station.radius;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,80,80,${0.5 + blink * 0.5})`;
  ctx.beginPath();
  ctx.arc(sx, sy - r - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  drawBodyLabel(ctx, station.name, sx, sy - r - 22, '#7df9ff');
}

function drawAsteroid(ctx, rock, camera) {
  const sx = rock.x - camera.x;
  const sy = rock.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#8d8d9a';
  ctx.strokeStyle = '#5a5a66';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = rock.radius * (0.82 + 0.18 * Math.sin(i * 2.7 + rock.id.length));
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDerelict(ctx, wreck, camera, time) {
  if (wreck.salvaged) return;
  const sx = wreck.x - camera.x;
  const sy = wreck.y - camera.y;
  const blink = 0.5 + 0.5 * Math.sin(time * 2 + wreck.x * 0.01);
  ctx.strokeStyle = `rgba(255,200,90,${0.5 + blink * 0.5})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - 12, sy - 8, 24, 16);
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy + 8);
  ctx.lineTo(sx + 18, sy - 8);
  ctx.stroke();
  drawBodyLabel(ctx, `⚠ ${wreck.name}`, sx, sy - 20, '#ffd27d');
}

function drawRelic(ctx, relic, camera, time) {
  if (relic.collected) return;
  const sx = relic.x - camera.x;
  const sy = relic.y - camera.y;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.5 + relic.pulse);
  const glowR = 46 + pulse * 22;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
  g.addColorStop(0, `rgba(255,215,90,${0.55 * pulse})`);
  g.addColorStop(1, 'rgba(255,215,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
  ctx.fill();
  // Four-point star gem.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.6);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(4, -4, 16, 0);
  ctx.quadraticCurveTo(4, 4, 0, 16);
  ctx.quadraticCurveTo(-4, 4, -16, 0);
  ctx.quadraticCurveTo(-4, -4, 0, -16);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  drawBodyLabel(ctx, relic.gated ? `${relic.name} 🔒` : relic.name, sx, sy - 30, '#ffe9a8');
}

function drawNebulaGate(ctx, gate, camera, time) {
  const sx = gate.x - camera.x;
  const sy = gate.y - camera.y;
  const r = gate.radius;
  const g = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r);
  g.addColorStop(0, 'rgba(107,79,161,0.05)');
  g.addColorStop(0.85, 'rgba(107,79,161,0.22)');
  g.addColorStop(1, 'rgba(150,100,220,0.45)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(190,140,255,${0.5 + 0.3 * Math.sin(time * 1.8)})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawBodyLabel(ctx, 'GERBANG NEBULA — butuh Ion Drive', sx, sy - r - 8, '#d9b8ff');
}

/** drawShip: slim hull, salvage wings, navigation lights, thrust flame. */
export function drawShip(ctx, ship, camera, time) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker - 12, 0);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,60,0.7)');
    flame.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flicker - 10, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#c8d4e8';
  ctx.strokeStyle = '#5f7089';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7df9ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a97ad';
  ctx.fillRect(-14, -14, 12, 4);
  ctx.fillRect(-14, 10, 12, 4);
  const blink = Math.sin(time * 6) > 0;
  ctx.fillStyle = blink ? '#ff5a5a' : '#7a2020';
  ctx.beginPath();
  ctx.arc(-10, -8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? '#5aff8a' : '#1d5a2e';
  ctx.beginPath();
  ctx.arc(-10, 8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** drawCompass: arrow + distance to the nearest uncollected relic. */
export function drawCompass(ctx, world, ship, viewW) {
  const near = nearestRelic(world, ship.x, ship.y);
  ctx.save();
  ctx.textAlign = 'center';
  if (!near) {
    ctx.fillStyle = '#7df9ff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('SEMUA RELIK TERKUMPUL ★', viewW / 2, 30);
    ctx.restore();
    return;
  }
  const angle = Math.atan2(near.relic.y - ship.y, near.relic.x - ship.x);
  const cx = viewW / 2;
  const cy = 34;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd75a';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.rotate(-angle);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '12px monospace';
  ctx.fillText(`${near.relic.name} — ${Math.round(near.distance)}u`, 0, 34);
  ctx.restore();
}

/** drawMinimap: whole sector scaled into the bottom-left corner. */
export function drawMinimap(ctx, world, ship, viewW, viewH) {
  const size = MINIMAP_SIZE;
  const x0 = 14;
  const y0 = viewH - size - 14;
  const scale = size / WORLD_SIZE;
  ctx.save();
  ctx.fillStyle = 'rgba(4,10,24,0.82)';
  ctx.strokeStyle = 'rgba(125,249,255,0.5)';
  ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeRect(x0, y0, size, size);
  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PETA SEKTOR', x0 + 6, y0 + 13);
  for (const neb of world.nebulas) {
    ctx.fillStyle = hexToRgba(neb.color, 0.25);
    ctx.beginPath();
    ctx.arc(x0 + neb.x * scale, y0 + neb.y * scale, Math.max(2, neb.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,140,255,0.9)';
  ctx.beginPath();
  ctx.arc(x0 + world.nebulaGate.x * scale, y0 + world.nebulaGate.y * scale, world.nebulaGate.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  for (const planet of world.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(x0 + planet.x * scale, y0 + planet.y * scale, Math.max(2.5, planet.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const station of world.stations) {
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(x0 + station.x * scale - 2, y0 + station.y * scale - 2, 4, 4);
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    ctx.fillStyle = '#ffd75a';
    ctx.beginPath();
    ctx.arc(x0 + relic.x * scale, y0 + relic.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + ship.x * scale, y0 + ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(x0 + ship.x * scale, y0 + ship.y * scale, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** drawBigMap: full-sector overlay toggled with M. */
export function drawBigMap(ctx, world, ship, viewW, viewH) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,6,16,0.92)';
  ctx.fillRect(0, 0, viewW, viewH);
  const margin = 70;
  const size = Math.min(viewW - margin * 2, viewH - margin * 2 - 40);
  const x0 = (viewW - size) / 2;
  const y0 = (viewH - size) / 2 + 20;
  const scale = size / WORLD_SIZE;
  ctx.strokeStyle = 'rgba(125,249,255,0.6)';
  ctx.strokeRect(x0, y0, size, size);
  ctx.fillStyle = '#7df9ff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PETA SEKTOR LUMEN — tekan M untuk menutup', viewW / 2, y0 - 16);
  for (const neb of world.nebulas) {
    ctx.fillStyle = hexToRgba(neb.color, 0.3);
    ctx.beginPath();
    ctx.arc(x0 + neb.x * scale, y0 + neb.y * scale, Math.max(3, neb.radius * scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,140,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x0 + world.nebulaGate.x * scale, y0 + world.nebulaGate.y * scale, world.nebulaGate.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  for (const planet of world.planets) {
    const px = x0 + planet.x * scale;
    const py = y0 + planet.y * scale;
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(4, planet.radius * scale * 1.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = planet.discovered ? '#7df9ff' : '#cfe4ff';
    ctx.fillText(planet.name, px + 10, py + 4);
  }
  for (const station of world.stations) {
    const px = x0 + station.x * scale;
    const py = y0 + station.y * scale;
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.fillText(station.name, px + 10, py + 4);
  }
  for (const relic of world.relics) {
    if (relic.collected) continue;
    const px = x0 + relic.x * scale;
    const py = y0 + relic.y * scale;
    ctx.fillStyle = '#ffd75a';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(relic.name, px + 10, py + 4);
  }
  const sx = x0 + ship.x * scale;
  const sy = y0 + ship.y * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KESTREL (kamu)', sx + 10, sy + 4);
  ctx.restore();
}

/** drawWorldFrame renders one full gameplay frame. */
export function drawWorldFrame(ctx, world, ship, camera, viewW, viewH, time, particles, showMap) {
  ctx.fillStyle = '#060a18';
  ctx.fillRect(0, 0, viewW, viewH);
  drawStars(ctx, world, camera, viewW, viewH, time);
  drawNebulas(ctx, world, camera, viewW, viewH);
  drawNebulaGate(ctx, world.nebulaGate, camera, time);
  for (const planet of world.planets) {
    if (planet.x - camera.x < -200 || planet.x - camera.x > viewW + 200) continue;
    if (planet.y - camera.y < -200 || planet.y - camera.y > viewH + 200) continue;
    drawPlanet(ctx, planet, camera, time);
  }
  for (const station of world.stations) drawStation(ctx, station, camera, time);
  for (const wreck of world.derelicts) drawDerelict(ctx, wreck, camera, time);
  for (const relic of world.relics) drawRelic(ctx, relic, camera, time);
  for (const rock of world.asteroids) {
    if (rock.x - camera.x < -40 || rock.x - camera.x > viewW + 40) continue;
    if (rock.y - camera.y < -40 || rock.y - camera.y > viewH + 40) continue;
    drawAsteroid(ctx, rock, camera);
  }
  drawParticles(ctx, particles, camera);
  drawShip(ctx, ship, camera, time);
  drawCompass(ctx, world, ship, viewW);
  drawMinimap(ctx, world, ship, viewW, viewH);
  if (showMap) drawBigMap(ctx, world, ship, viewW, viewH);
}

function hashString(str) {
  let h = 7;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 2147483647;
  return h || 1;
}

function lighten(hex, amount) {
  const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + 255 * amount);
  const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + 255 * amount);
  const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + 255 * amount);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function darken(hex, amount) {
  const r = parseInt(hex.slice(1, 3), 16) * (1 - amount);
  const g = parseInt(hex.slice(3, 5), 16) * (1 - amount);
  const b = parseInt(hex.slice(5, 7), 16) * (1 - amount);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
