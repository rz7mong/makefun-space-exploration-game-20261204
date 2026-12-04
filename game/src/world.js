/**
 * world.js — Sektor Lumen: dunia seeded deterministik untuk game "Lumen Drift".
 *
 * Satu sektor besar yang sama di setiap run (seed tetap 20261204), supaya
 * screenshot deterministik dan rute yang dipelajari pemain tetap berlaku.
 * Isinya: 8 planet bernama, 3 stasiun, 2 sabuk asteroid, 6 lokasi Relik
 * Bintang, dan 12 derelict/artefak.
 */

export const WORLD_SEED = 20261204;
export const WORLD_WIDTH = 6400;
export const WORLD_HEIGHT = 4200;

/**
 * Seeded RNG mulberry32 — ditulis sendiri, tanpa dependensi.
 * Mengembalikan fungsi yang menghasilkan angka acak deterministik 0..1.
 */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextSeededRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mengembalikan bilangan bulat acak dalam [min, max] dari RNG seeded. */
export function seededInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Memilih satu elemen array secara acak dari RNG seeded. */
export function seededPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** Jarak Euclidean antara dua titik dunia. */
export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Sudut (radian) dari titik A menuju titik B. */
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

const PLANET_DEFINITIONS = [
  {
    name: 'Vermilion',
    color: '#e07840',
    atmosphere: '#ff9a5c',
    surface: 'desert',
    radius: 190,
    description: 'Gurun karat raksasa; badai pasirnya menelan sinyal radio.',
  },
  {
    name: 'Thalassa',
    color: '#2a7fd4',
    atmosphere: '#7ec8ff',
    surface: 'ocean',
    radius: 170,
    description: 'Samudra biru tanpa daratan; arus bawahnya menyimpan panas purba.',
  },
  {
    name: 'Mirelle',
    color: '#c9a86a',
    atmosphere: '#e8d29a',
    surface: 'clouds',
    radius: 150,
    description: 'Planet awan emas; kota terapungnya sudah lama ditinggalkan.',
  },
  {
    name: 'Kargath',
    color: '#8a8f98',
    atmosphere: '#b9bec7',
    surface: 'craters',
    radius: 130,
    description: 'Bulan batu penuh kawah; bekas tambang tua masih berasap.',
  },
  {
    name: 'Sylvara',
    color: '#3fae7a',
    atmosphere: '#8fe3b0',
    surface: 'forest',
    radius: 160,
    description: 'Hutan lumut raksasa menutupi seluruh benua; spora berpendar malam hari.',
  },
  {
    name: 'Nyx',
    color: '#5a4a8a',
    atmosphere: '#9a86d8',
    surface: 'ice',
    radius: 140,
    description: 'Dunia es ungu; aurora-nya memantul di lautan beku.',
  },
  {
    name: 'Ember',
    color: '#d84a2a',
    atmosphere: '#ff7a4d',
    surface: 'lava',
    radius: 120,
    description: 'Gunung berapi aktif; sungainya lava yang tak pernah padam.',
  },
  {
    name: 'Pale',
    color: '#d8d8c8',
    atmosphere: '#f2f2e8',
    surface: 'craters',
    radius: 110,
    description: 'Planet pucat berkabut tipis; permukaannya retak seperti kaca tua.',
  },
];

const STATION_DEFINITIONS = [
  {
    name: 'Stasiun Meridian',
    description: 'Pos dagang utama sektor Lumen — isi ulang fuel dan perbaikan hull.',
  },
  {
    name: 'Stasiun Halcyon',
    description: 'Pos pengamatan tua; kru-nya ramah pada pilot salvage.',
  },
  {
    name: 'Stasiun Vostok',
    description: 'Depo bahan bakar pinggiran; harga murah, antrean panjang.',
  },
];

const RELIC_NAMES = [
  'Relik Fajar',
  'Relik Pasang',
  'Relik Gema',
  'Relik Cinder',
  'Relik Kabut',
  'Relik Zenith',
];

const DERELICT_NAMES = [
  'Vostok-9',
  'Kestrel Lama',
  'SS Halcyon',
  'Barge Meridian',
  'Pioneer-3',
  'Kapal Kargo Orin',
  'Wahana Survey K-7',
  'Freighter Lumen',
  'Kapal Penambang Duro',
  'Shuttle Icarus',
  'Stasiun Riset Tethys',
  'Kapal Patroli Sable',
];

/**
 * Membangun dunia Sektor Lumen dari seed tetap.
 * Mengembalikan objek dunia lengkap: planet, stasiun, sabuk asteroid,
 * lokasi relik, derelict, dan asteroid individual.
 */
export function generateSectorWorld(seed = WORLD_SEED) {
  const random = createSeededRandom(seed);

  const planets = PLANET_DEFINITIONS.map((definition, index) => {
    // Planet disebar memakai pola cincin + jitter agar tidak saling tumpang tindih.
    const ringAngle = (index / PLANET_DEFINITIONS.length) * Math.PI * 2 + random() * 0.5;
    const ringRadius = 900 + (index % 3) * 650 + random() * 350;
    const x = WORLD_WIDTH / 2 + Math.cos(ringAngle) * ringRadius;
    const y = WORLD_HEIGHT / 2 + Math.sin(ringAngle) * ringRadius * 0.62;
    return {
      id: `planet-${index}`,
      kind: 'planet',
      name: definition.name,
      description: definition.description,
      color: definition.color,
      atmosphere: definition.atmosphere,
      surface: definition.surface,
      radius: definition.radius,
      x: Math.max(320, Math.min(WORLD_WIDTH - 320, x)),
      y: Math.max(300, Math.min(WORLD_HEIGHT - 300, y)),
      rotationSpeed: (random() - 0.5) * 0.02,
    };
  });

  const stations = STATION_DEFINITIONS.map((definition, index) => {
    const angle = (index / STATION_DEFINITIONS.length) * Math.PI * 2 + 0.6;
    const x = WORLD_WIDTH / 2 + Math.cos(angle) * 1500;
    const y = WORLD_HEIGHT / 2 + Math.sin(angle) * 950;
    return {
      id: `station-${index}`,
      kind: 'station',
      name: definition.name,
      description: definition.description,
      x,
      y,
      radius: 46,
      dockRadius: 170,
    };
  });

  const asteroidBelts = [
    {
      id: 'belt-outer',
      name: 'Sabuk Luar',
      centerX: WORLD_WIDTH / 2 - 500,
      centerY: WORLD_HEIGHT / 2,
      radiusX: 1900,
      radiusY: 900,
      asteroidCount: 46,
    },
    {
      id: 'belt-inner',
      name: 'Sabuk Dalam',
      centerX: WORLD_WIDTH / 2 + 900,
      centerY: WORLD_HEIGHT / 2 + 300,
      radiusX: 900,
      radiusY: 560,
      asteroidCount: 30,
    },
  ];

  const asteroids = [];
  for (const belt of asteroidBelts) {
    for (let i = 0; i < belt.asteroidCount; i++) {
      const beltAngle = random() * Math.PI * 2;
      const beltT = 0.55 + random() * 0.45;
      asteroids.push({
        id: `${belt.id}-rock-${i}`,
        beltId: belt.id,
        x: belt.centerX + Math.cos(beltAngle) * belt.radiusX * beltT,
        y: belt.centerY + Math.sin(beltAngle) * belt.radiusY * beltT,
        radius: 14 + random() * 26,
        angle: random() * Math.PI * 2,
        spin: (random() - 0.5) * 0.9,
        driftX: (random() - 0.5) * 6,
        driftY: (random() - 0.5) * 6,
        shade: 110 + Math.floor(random() * 60),
        vertices: buildAsteroidOutline(random),
      });
    }
  }

  const relics = RELIC_NAMES.map((name, index) => {
    // Relik disebar jauh dari pusat; relik terakhir berada di balik gerbang nebula.
    const angle = (index / RELIC_NAMES.length) * Math.PI * 2 + random() * 0.6;
    const distance = 1500 + random() * 900;
    const x = WORLD_WIDTH / 2 + Math.cos(angle) * distance;
    const y = WORLD_HEIGHT / 2 + Math.sin(angle) * distance * 0.62;
    return {
      id: `relic-${index}`,
      kind: 'relic',
      name,
      x: Math.max(260, Math.min(WORLD_WIDTH - 260, x)),
      y: Math.max(240, Math.min(WORLD_HEIGHT - 240, y)),
      radius: 26,
      collected: false,
      requiresIonDrive: index === RELIC_NAMES.length - 1,
      glowPhase: random() * Math.PI * 2,
    };
  });

  const derelicts = DERELICT_NAMES.map((name, index) => {
    const x = 350 + random() * (WORLD_WIDTH - 700);
    const y = 300 + random() * (WORLD_HEIGHT - 600);
    return {
      id: `derelict-${index}`,
      kind: 'derelict',
      name,
      x,
      y,
      radius: 30,
      scanned: false,
      salvageCredits: 25 + seededInt(random, 0, 5) * 10,
      grantsIonDrive: index === 4,
    };
  });

  return {
    seed,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    planets,
    stations,
    asteroidBelts,
    asteroids,
    relics,
    derelicts,
    nebulae: buildNebulaClouds(random),
    starLayers: buildStarLayers(random),
  };
}

/** Garis bentuk acak (tapi seeded) untuk satu asteroid. */
function buildAsteroidOutline(random) {
  const points = [];
  const count = 9;
  for (let i = 0; i < count; i++) {
    points.push(0.72 + random() * 0.45);
  }
  return points;
}

/** Awan nebula lembut (ungu + teal) di posisi tetap. */
function buildNebulaClouds(random) {
  const clouds = [];
  const palette = ['#6b4fa1', '#2a9d8f', '#6b4fa1', '#4a3a8a', '#2a9d8f'];
  for (let i = 0; i < 9; i++) {
    clouds.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      radius: 420 + random() * 620,
      color: palette[i % palette.length],
      alpha: 0.05 + random() * 0.05,
    });
  }
  return clouds;
}

/** Tiga lapis bintang untuk parallax (dekat, tengah, jauh). */
function buildStarLayers(random) {
  const layers = [];
  const counts = [90, 160, 260];
  const sizes = [2.2, 1.5, 1.0];
  const depths = [0.25, 0.5, 0.85];
  for (let layer = 0; layer < 3; layer++) {
    const stars = [];
    for (let i = 0; i < counts[layer]; i++) {
      stars.push({
        x: random() * WORLD_WIDTH,
        y: random() * WORLD_HEIGHT,
        size: sizes[layer] * (0.6 + random() * 0.8),
        brightness: 0.35 + random() * 0.65,
        twinklePhase: random() * Math.PI * 2,
      });
    }
    layers.push({ depth: depths[layer], stars });
  }
  return layers;
}

/**
 * Relik terdekat yang belum dikumpulkan dari posisi kapal.
 * Mengembalikan null bila semua relik sudah dikumpulkan.
 */
export function findNearestUncollectedRelic(world, shipX, shipY) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const relic of world.relics) {
    if (relic.collected) continue;
    const distance = distanceBetween(shipX, shipY, relic.x, relic.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = relic;
    }
  }
  return nearest === null ? null : { relic: nearest, distance: nearestDistance };
}

/** Jumlah relik yang sudah dikumpulkan. */
export function countCollectedRelics(world) {
  return world.relics.filter((relic) => relic.collected).length;
}

/** Planet terdekat dari posisi kapal (untuk scan mouse / info). */
export function findNearestPlanet(world, x, y) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const planet of world.planets) {
    const distance = distanceBetween(x, y, planet.x, planet.y) - planet.radius;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = planet;
    }
  }
  return nearest === null ? null : { planet: nearest, distance: Math.max(0, nearestDistance) };
}

/** Stasiun terdekat dari posisi kapal (untuk docking). */
export function findNearestStation(world, x, y) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const station of world.stations) {
    const distance = distanceBetween(x, y, station.x, station.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = station;
    }
  }
  return nearest === null ? null : { station: nearest, distance: nearestDistance };
}
