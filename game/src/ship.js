// ship.js — Kestrel salvage ship: thrust physics, fuel, hull, docking.
// Drift is free, thrust burns fuel: the route is the decision.

import { distance } from './world.js';

export const SHIP_RADIUS = 16;
export const MAX_SPEED = 330;
export const THRUST_ACCEL = 170;
export const ROT_SPEED = 3.4;
export const FUEL_BURN_PER_SECOND = 2.4;
export const ION_DRIVE_BURN = 1.1;
export const COLLISION_DAMAGE = 12;
export const COLLISION_COOLDOWN = 1.0;
export const DOCK_RANGE_STATION = 150;
export const DOCK_RANGE_PLANET = 90;

/** Fresh ship at the sector spawn point. */
export function createShip(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: 100,
    hull: 100,
    credits: 0,
    relics: 0,
    hasIonDrive: false,
    thrusting: false,
    collisionCooldown: 0,
    dockCooldown: 0,
  };
}

/**
 * updateShip integrates thrust + drift for one frame.
 * Returns true while the main engine is burning (for audio + flame).
 */
export function updateShip(ship, input, dt) {
  if (input.left) ship.angle -= ROT_SPEED * dt;
  if (input.right) ship.angle += ROT_SPEED * dt;

  const wantThrust = input.thrust && ship.fuel > 0;
  ship.thrusting = wantThrust;
  if (wantThrust) {
    const burn = ship.hasIonDrive ? ION_DRIVE_BURN : FUEL_BURN_PER_SECOND;
    ship.fuel = Math.max(0, ship.fuel - burn * dt);
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
  }

  // Gentle drag so drift decays slowly; top speed is capped, not forced.
  const drag = Math.pow(0.35, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge: bounce back inside the sector instead of escaping.
  const margin = 60;
  const size = 6000;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > size - margin) { ship.x = size - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > size - margin) { ship.y = size - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.collisionCooldown > 0) ship.collisionCooldown -= dt;
  if (ship.dockCooldown > 0) ship.dockCooldown -= dt;
  return ship.thrusting;
}

/**
 * checkAsteroidCollisions tests the ship against every asteroid.
 * On hit: hull -12, velocity reflected away from the rock, brief immunity.
 * Returns the asteroid hit, or null.
 */
export function checkAsteroidCollisions(ship, asteroids) {
  if (ship.collisionCooldown > 0) return null;
  for (const rock of asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP_RADIUS) {
      // Dead-centre hit (d === 0): the normal is undefined, so push +x;
      // without this the ship never separates and takes repeated hits.
      let nx = (ship.x - rock.x) / (d || 1);
      let ny = (ship.y - rock.y) / (d || 1);
      if (d === 0) { nx = 1; ny = 0; }
      const dot = ship.vx * nx + ship.vy * ny;
      ship.vx -= 2 * dot * nx;
      ship.vy -= 2 * dot * ny;
      ship.vx *= 0.7;
      ship.vy *= 0.7;
      ship.x = rock.x + nx * (rock.radius + SHIP_RADIUS + 2);
      ship.y = rock.y + ny * (rock.radius + SHIP_RADIUS + 2);
      ship.hull = Math.max(0, ship.hull - COLLISION_DAMAGE);
      ship.collisionCooldown = COLLISION_COOLDOWN;
      return rock;
    }
  }
  return null;
}

/** Nearest dockable target (station or planet) within docking range, or null. */
export function dockableTarget(ship, world) {
  for (const station of world.stations) {
    if (distance(ship.x, ship.y, station.x, station.y) < station.radius + DOCK_RANGE_STATION) {
      return { kind: 'station', target: station };
    }
  }
  for (const planet of world.planets) {
    if (distance(ship.x, ship.y, planet.x, planet.y) < planet.radius + DOCK_RANGE_PLANET) {
      return { kind: 'planet', target: planet };
    }
  }
  return null;
}

/**
 * tryDock refuels and repairs at a station, or just refuels a little at a
 * planet (orbital scoop). Returns a one-line dialog string, or null.
 */
export function tryDock(ship, world) {
  if (ship.dockCooldown > 0) return null;
  const found = dockableTarget(ship, world);
  if (!found) return null;
  ship.dockCooldown = 1.5;
  ship.vx *= 0.2;
  ship.vy *= 0.2;
  if (found.kind === 'station') {
    ship.fuel = 100;
    ship.hull = 100;
    return `Docking di ${found.target.name}: fuel penuh, hull diperbaiki. "Selamat datang kembali, pilot."`;
  }
  ship.fuel = Math.min(100, ship.fuel + 35);
  return `Orbit ${found.target.name}: scoop atmosfer +35 fuel. "${found.target.desc}"`;
}

/** Stranded: fuel empty and no station close enough to reach by drifting. */
export function isStranded(ship, world) {
  if (ship.fuel > 0) return false;
  for (const station of world.stations) {
    if (distance(ship.x, ship.y, station.x, station.y) < station.radius + 420) return false;
  }
  return true;
}
