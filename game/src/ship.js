// Lumen Drift — kapal salvage "Kestrel": fisika, fuel, hull, docking.
// Thrust membakar fuel; melayang (drift) gratis tapi lambat —
// keputusan bahan bakar adalah keputusan inti game ini.

import { distanceBetween } from './world.js';

export const SHIP_RADIUS = 14;
export const SHIP_THRUST_ACCEL = 150;
export const SHIP_MAX_SPEED = 280;
export const SHIP_TURN_RATE = 2.9;
export const SHIP_BRAKE_DAMPING = 2.2;
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const FUEL_BURN_PER_SECOND = 2.0;
export const FUEL_BURN_ION_DRIVE_PER_SECOND = 0.9;
export const ASTEROID_DAMAGE = 12;
export const PLANET_DAMAGE = 6;
export const COLLISION_INVULNERABLE_SECONDS = 0.9;
export const DOCK_FUEL_FROM_PLANET = 30;

/** Kapal baru di titik spawn yang aman. */
export function createShip(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    velocityX: 0,
    velocityY: 0,
    angle: -Math.PI / 2,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    credits: 0,
    relicsCollected: 0,
    ionDrive: false,
    radius: SHIP_RADIUS,
    thrusting: false,
    invulnerableUntil: 0,
    dockCooldownUntil: 0,
  };
}

/**
 * Perbarui fisika kapal satu frame.
 * input: { thrust, brake, turnLeft, turnRight } dari input.js.
 * Mengembalikan true bila mesin menyala (untuk suara + partikel).
 */
export function updateShipPhysics(ship, input, deltaSeconds, missionTimeSeconds) {
  const turning = (input.turnRight ? 1 : 0) - (input.turnLeft ? 1 : 0);
  ship.angle += turning * SHIP_TURN_RATE * deltaSeconds;

  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    ship.thrusting = true;
    const burnRate = ship.ionDrive ? FUEL_BURN_ION_DRIVE_PER_SECOND : FUEL_BURN_PER_SECOND;
    ship.fuel = Math.max(0, ship.fuel - burnRate * deltaSeconds);
    ship.velocityX += Math.cos(ship.angle) * SHIP_THRUST_ACCEL * deltaSeconds;
    ship.velocityY += Math.sin(ship.angle) * SHIP_THRUST_ACCEL * deltaSeconds;
  }
  if (input.brake) {
    const damping = Math.max(0, 1 - SHIP_BRAKE_DAMPING * deltaSeconds);
    ship.velocityX *= damping;
    ship.velocityY *= damping;
  }

  // Batas kecepatan maksimum.
  const speed = Math.hypot(ship.velocityX, ship.velocityY);
  if (speed > SHIP_MAX_SPEED) {
    ship.velocityX = (ship.velocityX / speed) * SHIP_MAX_SPEED;
    ship.velocityY = (ship.velocityY / speed) * SHIP_MAX_SPEED;
  }

  ship.x += ship.velocityX * deltaSeconds;
  ship.y += ship.velocityY * deltaSeconds;
  return ship.thrusting;
}

/**
 * Pantulkan kapal dari sebuah rintangan bundar (asteroid / planet).
 * Menangani kasus degenerat jarak 0 dengan normal default (1, 0),
 * agar kapal tidak terjebak dan tidak terkena double-hit.
 * Mengembalikan besar kerusakan, atau 0 bila tidak bertabrakan.
 */
export function bounceShipOffObstacle(ship, obstacleX, obstacleY, obstacleRadius, damage, missionTimeSeconds) {
  const dx = ship.x - obstacleX;
  const dy = ship.y - obstacleY;
  const distance = Math.hypot(dx, dy);
  const minDistance = obstacleRadius + ship.radius;
  if (distance >= minDistance) return 0;

  // Normal tabrakan; bila tepat di pusat, pakai arah default.
  let normalX = 1;
  let normalY = 0;
  if (distance > 0.0001) {
    normalX = dx / distance;
    normalY = dy / distance;
  }
  // Dorong kapal keluar dari tumpang-tindih.
  ship.x = obstacleX + normalX * (minDistance + 1);
  ship.y = obstacleY + normalY * (minDistance + 1);
  // Pantulkan komponen kecepatan sepanjang normal, redam 50%.
  const velocityAlongNormal = ship.velocityX * normalX + ship.velocityY * normalY;
  if (velocityAlongNormal < 0) {
    ship.velocityX -= 1.5 * velocityAlongNormal * normalX;
    ship.velocityY -= 1.5 * velocityAlongNormal * normalY;
  }
  if (missionTimeSeconds < ship.invulnerableUntil) return 0;
  ship.hull = Math.max(0, ship.hull - damage);
  ship.invulnerableUntil = missionTimeSeconds + COLLISION_INVULNERABLE_SECONDS;
  return damage;
}

/** Stasiun terdekat dalam jangkauan docking, atau null. */
export function findDockableStation(ship, world) {
  let best = null;
  let bestDistance = Infinity;
  for (const station of world.stations) {
    const d = distanceBetween(ship.x, ship.y, station.x, station.y);
    if (d < station.dockRadius && d < bestDistance) {
      best = station;
      bestDistance = d;
    }
  }
  return best;
}

/** Planet terdekat dalam jangkauan singgah, atau null. */
export function findLandablePlanet(ship, world) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of world.planets) {
    const d = distanceBetween(ship.x, ship.y, planet.x, planet.y) - planet.radius;
    if (d < 110 && d < bestDistance) {
      best = planet;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Docking di stasiun: fuel dan hull kembali penuh.
 * Mengembalikan ringkasan untuk log + suara.
 */
export function dockAtStation(ship, station, missionTimeSeconds) {
  const fuelBefore = ship.fuel;
  const hullBefore = ship.hull;
  ship.fuel = FUEL_MAX;
  ship.hull = HULL_MAX;
  ship.velocityX = 0;
  ship.velocityY = 0;
  ship.dockCooldownUntil = missionTimeSeconds + 1;
  return {
    kind: 'station',
    name: station.name,
    fuelBefore,
    hullBefore,
    logLine: `Docking di ${station.name}: fuel ${Math.round(fuelBefore)} → 100, hull ${Math.round(hullBefore)} → 100`,
    dialogLine: station.greeting,
  };
}

/**
 * Singgah di planet: isi fuel sebagian (+30), tanpa repair.
 * Mengembalikan ringkasan untuk log + suara.
 */
export function landOnPlanet(ship, planet, missionTimeSeconds) {
  const fuelBefore = ship.fuel;
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + DOCK_FUEL_FROM_PLANET);
  ship.velocityX *= 0.2;
  ship.velocityY *= 0.2;
  ship.dockCooldownUntil = missionTimeSeconds + 1;
  return {
    kind: 'planet',
    name: planet.name,
    fuelBefore,
    hullBefore: ship.hull,
    logLine: `Singgah di ${planet.name}: fuel ${Math.round(fuelBefore)} → ${Math.round(ship.fuel)} (tanpa repair)`,
    dialogLine: `${planet.name} — ${planet.description}`,
  };
}
