/**
 * ship.js — Kapal salvage "Kestrel": fisika, bahan bakar, hull, dan docking.
 *
 * Keputusan inti game: setiap dorongan (thrust) membakar fuel; melayang
 * (drift) gratis tapi lambat. Tabrakan asteroid merusak hull dan memantulkan
 * kapal. Docking di stasiun mengisi fuel dan memperbaiki hull.
 */

export const SHIP_MAX_SPEED = 340;
export const SHIP_THRUST_ACCELERATION = 260;
export const SHIP_ROTATION_SPEED = 3.4;
export const SHIP_FUEL_BURN_PER_SECOND = 4.5;
export const SHIP_ASTEROID_DAMAGE = 12;
export const SHIP_MAX_FUEL = 100;
export const SHIP_MAX_HULL = 100;

/** Keadaan awal kapal Kestrel di tengah sektor, menghadap ke atas. */
export function createSalvageShip(world) {
  return {
    name: 'Kestrel',
    x: world.width / 2,
    y: world.height / 2 + 420,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP_MAX_FUEL,
    hull: SHIP_MAX_HULL,
    credits: 0,
    relicsCollected: 0,
    hasIonDrive: false,
    thrusting: false,
    collisionCooldown: 0,
    dockedAt: null,
    dockMessage: '',
    stranded: false,
  };
}

/**
 * Memperbarui fisika kapal satu frame.
 * `controls` berisi: thrust (bool), rotateLeft, rotateRight, brake (bool).
 * `deltaSeconds` adalah waktu sejak frame sebelumnya.
 */
export function updateSalvageShip(ship, controls, deltaSeconds, world) {
  if (ship.dockedAt !== null) {
    // Kapal yang sedang dock tidak bergerak; isi ulang ditangani docking.
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    return;
  }

  if (controls.rotateLeft) ship.angle -= SHIP_ROTATION_SPEED * deltaSeconds;
  if (controls.rotateRight) ship.angle += SHIP_ROTATION_SPEED * deltaSeconds;

  ship.thrusting = false;
  if (controls.thrust && ship.fuel > 0) {
    const accelerationX = Math.cos(ship.angle) * SHIP_THRUST_ACCELERATION;
    const accelerationY = Math.sin(ship.angle) * SHIP_THRUST_ACCELERATION;
    ship.vx += accelerationX * deltaSeconds;
    ship.vy += accelerationY * deltaSeconds;
    ship.fuel = Math.max(0, ship.fuel - SHIP_FUEL_BURN_PER_SECOND * deltaSeconds);
    ship.thrusting = true;
  }

  if (controls.brake) {
    // Rem lembut: redam kecepatan tanpa membakar fuel.
    const brakeFactor = Math.max(0, 1 - 2.2 * deltaSeconds);
    ship.vx *= brakeFactor;
    ship.vy *= brakeFactor;
  }

  // Batas kecepatan maksimum (drift tetap terasa karena tanpa gesekan ruang).
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * deltaSeconds;
  ship.y += ship.vy * deltaSeconds;

  // Batas tepi sektor: pantul lembut, kapal tidak bisa keluar peta.
  const margin = 24;
  if (ship.x < margin) {
    ship.x = margin;
    ship.vx = Math.abs(ship.vx) * 0.5;
  }
  if (ship.x > world.width - margin) {
    ship.x = world.width - margin;
    ship.vx = -Math.abs(ship.vx) * 0.5;
  }
  if (ship.y < margin) {
    ship.y = margin;
    ship.vy = Math.abs(ship.vy) * 0.5;
  }
  if (ship.y > world.height - margin) {
    ship.y = world.height - margin;
    ship.vy = -Math.abs(ship.vy) * 0.5;
  }

  if (ship.collisionCooldown > 0) {
    ship.collisionCooldown -= deltaSeconds;
  }

  // Terdampar: fuel habis dan kapal hampir berhenti jauh dari stasiun.
  ship.stranded =
    ship.fuel <= 0 &&
    speed < 12 &&
    !isNearAnyStation(world, ship.x, ship.y, 420);
}

/** True bila posisi (x, y) berada dalam jangkauan dock stasiun mana pun. */
export function isNearAnyStation(world, x, y, extraRange = 0) {
  for (const station of world.stations) {
    const distance = Math.hypot(station.x - x, station.y - y);
    if (distance <= station.dockRadius + extraRange) return true;
  }
  return false;
}

/**
 * Memeriksa tabrakan kapal dengan asteroid.
 * Tabrakan: hull −12, pantulan menjauhi asteroid, cooldown 1 detik agar
 * satu asteroid tidak menghantam berkali-kali dalam satu lewat.
 * Mengembalikan asteroid yang menabrak, atau null.
 */
export function checkAsteroidCollisions(ship, world) {
  if (ship.collisionCooldown > 0 || ship.dockedAt !== null) return null;
  for (const asteroid of world.asteroids) {
    const distance = Math.hypot(asteroid.x - ship.x, asteroid.y - ship.y);
    const hitDistance = asteroid.radius + 16;
    if (distance < hitDistance) {
      const pushAngle = Math.atan2(ship.y - asteroid.y, ship.x - asteroid.x);
      const bounceSpeed = Math.max(140, Math.hypot(ship.vx, ship.vy) * 0.7);
      ship.vx = Math.cos(pushAngle) * bounceSpeed;
      ship.vy = Math.sin(pushAngle) * bounceSpeed;
      ship.x = asteroid.x + Math.cos(pushAngle) * (hitDistance + 4);
      ship.y = asteroid.y + Math.sin(pushAngle) * (hitDistance + 4);
      ship.hull = Math.max(0, ship.hull - SHIP_ASTEROID_DAMAGE);
      ship.collisionCooldown = 1;
      return asteroid;
    }
  }
  return null;
}

/**
 * Memeriksa tabrakan kapal dengan planet (pantul lembut, kerusakan kecil).
 * Mengembalikan planet yang ditabrak, atau null.
 */
export function checkPlanetCollisions(ship, world) {
  if (ship.collisionCooldown > 0 || ship.dockedAt !== null) return null;
  for (const planet of world.planets) {
    const distance = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    const hitDistance = planet.radius + 14;
    if (distance < hitDistance) {
      const pushAngle = Math.atan2(ship.y - planet.y, ship.x - planet.x);
      ship.vx = Math.cos(pushAngle) * 90;
      ship.vy = Math.sin(pushAngle) * 90;
      ship.x = planet.x + Math.cos(pushAngle) * (hitDistance + 4);
      ship.y = planet.y + Math.sin(pushAngle) * (hitDistance + 4);
      ship.hull = Math.max(0, ship.hull - 6);
      ship.collisionCooldown = 1;
      return planet;
    }
  }
  return null;
}

/**
 * Mencoba docking di stasiun terdekat (tombol E).
 * Berhasil: fuel dan hull terisi penuh, kapal berhenti, pesan 1 baris.
 * Mengembalikan stasiun yang didock, atau null bila tidak ada stasiun dekat.
 */
export function tryDockAtStation(ship, world) {
  if (ship.dockedAt !== null) {
    ship.dockedAt = null;
    ship.dockMessage = 'Kestrel lepas dari dermaga. Selamat terbang.';
    return null;
  }
  for (const station of world.stations) {
    const distance = Math.hypot(station.x - ship.x, station.y - ship.y);
    if (distance <= station.dockRadius) {
      ship.dockedAt = station;
      ship.vx = 0;
      ship.vy = 0;
      ship.fuel = SHIP_MAX_FUEL;
      ship.hull = SHIP_MAX_HULL;
      ship.dockMessage = `${station.name}: fuel penuh, hull diperbaiki. ${station.description}`;
      return station;
    }
  }
  ship.dockMessage = 'Tidak ada stasiun dalam jangkauan dock.';
  return null;
}

/** Kecepatan kapal saat ini (untuk HUD). */
export function currentShipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** True bila kapal kehabisan fuel dan terdampar (kondisi kalah tahap 2). */
export function isShipStranded(ship) {
  return ship.stranded;
}

/** True bila hull kapal hancur (kondisi kalah tahap 2). */
export function isShipDestroyed(ship) {
  return ship.hull <= 0;
}
