// Lumen Drift — world generation.
// Satu sektor antariksa, dibuat oleh RNG seeded yang deterministik.
// Seed tetap WORLD_SEED = 20261204: dunia yang sama di setiap run,
// jadi screenshot dan rute pemain bisa diulang persis.

export const WORLD_SEED = 20261204;
export const WORLD_SIZE = 6000;
export const WORLD_CENTER = WORLD_SIZE / 2;

// Jarak aman minimum dari titik spawn ke asteroid terdekat (unit dunia).
export const SPAWN_SAFE_ASTEROID_DISTANCE = 450;
// Jarak aman minimum dari titik spawn ke planet terdekat (di luar radius planet).
export const SPAWN_SAFE_PLANET_CLEARANCE = 350;

/** mulberry32 — PRNG kecil yang deterministik, cocok untuk dunia seeded. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Delapan planet sektor Lumen: nama, jenis, warna, dan satu kalimat deskripsi. */
const PLANET_DEFINITIONS = [
  {
    name: 'Virelia',
    kind: 'Samudra',
    baseColor: '#2a9d8f',
    darkColor: '#14655d',
    lightColor: '#7fe0d2',
    atmosphere: '#2a9d8f',
    description: 'Samudra dangkal menutupi dua pertiga permukaan.',
  },
  {
    name: 'Kharos',
    kind: 'Gurun',
    baseColor: '#c96f2e',
    darkColor: '#7a3c14',
    lightColor: '#f0a35e',
    atmosphere: '#d98a4a',
    description: 'Badai debu merah menyapu dataran karat.',
  },
  {
    name: 'Tessan',
    kind: 'Es',
    baseColor: '#9fd8e8',
    darkColor: '#4d8ea6',
    lightColor: '#e6f7ff',
    atmosphere: '#a8dcec',
    description: 'Lapisan es retak di atas lautan bawah tanah.',
  },
  {
    name: 'Ondar',
    kind: 'Raksasa Gas',
    baseColor: '#d9a441',
    darkColor: '#8a6420',
    lightColor: '#f2cd7e',
    atmosphere: '#e0aa4e',
    description: 'Raksasa gas dengan sabuk awan keemasan.',
  },
  {
    name: 'Mirek',
    kind: 'Vulkanik',
    baseColor: '#a33327',
    darkColor: '#571610',
    lightColor: '#e06a4d',
    atmosphere: '#c14a35',
    description: 'Gunung berapi memuntahkan cahaya di malam hari.',
  },
  {
    name: 'Sylvaine',
    kind: 'Hutan',
    baseColor: '#4d8a4f',
    darkColor: '#27522a',
    lightColor: '#8cc98d',
    atmosphere: '#5da860',
    description: 'Hutan lumut raksasa terlihat dari orbit.',
  },
  {
    name: 'Brakka',
    kind: 'Berbatu',
    baseColor: '#8d7d6b',
    darkColor: '#54483c',
    lightColor: '#c2b3a1',
    atmosphere: '#a08e7c',
    description: 'Kawah kuno menandai permukaan berbatu.',
  },
  {
    name: 'Nerith',
    kind: 'Kristal',
    baseColor: '#6b4fa1',
    darkColor: '#3d2a63',
    lightColor: '#a98fd6',
    atmosphere: '#8a6cc2',
    description: 'Kristal ungu berpendar di lembah gelap.',
  },
];

/** Tiga stasiun: tempat docking untuk refuel + repair. */
const STATION_DEFINITIONS = [
  {
    name: 'Stasiun Meridian',
    x: 2350,
    y: 2150,
    greeting: 'Meridian: "Tangki penuh, lambung mulus. Terbang yang aman, Kestrel."',
  },
  {
    name: 'Stasiun Haven',
    x: 4250,
    y: 1750,
    greeting: 'Haven: "Selamat datang. Kopi panas dan fuel penuh menunggumu."',
  },
  {
    name: 'Outpost Kestrel',
    x: 1750,
    y: 4250,
    greeting: 'Kestrel Outpost: "Depot rumah. Isi ulang selesai — jangan lama-lama."',
  },
];

/** Dua sabuk asteroid yang mengorbit perlahan di sekitar pusat sabuknya. */
const BELT_DEFINITIONS = [
  { name: 'Sabuk Aurel', centerX: 1100, centerY: 4400, radius: 420, count: 42 },
  { name: 'Sabuk Thessa', centerX: 4900, centerY: 1500, radius: 380, count: 38 },
];

/** Enam Relik Bintang yang harus dikumpulkan untuk menang. */
const RELIC_DEFINITIONS = [
  { name: 'Relik Aurora', note: 'berdenyut biru di orbit Virelia' },
  { name: 'Relik Kharos', note: 'terjepit di tepi Sabuk Aurel' },
  { name: 'Relik Tessan', note: 'membeku di bayang Tessan' },
  { name: 'Relik Ondar', note: 'mengambang di cincin Ondar' },
  { name: 'Relik Mirek', note: 'terkubur dekat bangkai tua' },
  { name: 'Relik Nebula', note: 'tersembunyi di balik Gerbang Nebula' },
];

/** Dua belas derelict/artefak untuk salvage. Satu di antaranya menyimpan Ion Drive. */
const DERELICT_NAMES = [
  'SS Merak',
  'Kargo Helios',
  'Kapsul Aruna',
  'Bangkai Zephyr',
  'Freighter Nusa',
  'Sonda Pelita',
  'Kapal Karam Orin',
  'Derelict Sable',
  'Wahana Kirana',
  'Kargo Bima',
  'Sonda Wira',
  'Vostok-9',
];

/** Gerbang nebula: wilayah ungu yang hanya bisa dimasuki dengan Ion Drive. */
export const NEBULA_GATE = {
  name: 'Gerbang Nebula',
  centerX: 5100,
  centerY: 4700,
  radius: 380,
};

/**
 * Posisi asteroid pada waktu misi tertentu (detik).
 * Asteroid mengorbit perlahan di sekitar pusat sabuknya.
 */
export function asteroidPositionAt(asteroid, missionTimeSeconds) {
  const angle = asteroid.orbitAngle + asteroid.orbitSpeed * missionTimeSeconds;
  return {
    x: asteroid.beltCenterX + Math.cos(angle) * asteroid.orbitRadius,
    y: asteroid.beltCenterY + Math.sin(angle) * asteroid.orbitRadius,
  };
}

/**
 * Cari titik spawn yang aman: jauh dari semua asteroid, planet, stasiun,
 * sabuk, gerbang nebula, relik, dan derelict. Dipindai di atas grid
 * deterministik; kandidat dengan jarak minimum terbesar yang menang.
 * Perbaikan Tahap 3 atas catatan Tahap 1 (spawn lama terlalu dekat asteroid).
 */
export function findSafeSpawnPoint(world) {
  const step = 250;
  let best = null;
  let bestScore = -1;
  for (let x = 500; x <= WORLD_SIZE - 500; x += step) {
    for (let y = 500; y <= WORLD_SIZE - 500; y += step) {
      let minAsteroid = Infinity;
      for (const asteroid of world.asteroids) {
        const pos = asteroidPositionAt(asteroid, 0);
        const d = distanceBetween(x, y, pos.x, pos.y) - asteroid.size;
        if (d < minAsteroid) minAsteroid = d;
      }
      let minPlanet = Infinity;
      for (const planet of world.planets) {
        const d = distanceBetween(x, y, planet.x, planet.y) - planet.radius;
        if (d < minPlanet) minPlanet = d;
      }
      let minStation = Infinity;
      for (const station of world.stations) {
        const d = distanceBetween(x, y, station.x, station.y);
        if (d < minStation) minStation = d;
      }
      const gateDistance =
        distanceBetween(x, y, NEBULA_GATE.centerX, NEBULA_GATE.centerY) - NEBULA_GATE.radius;
      let beltClearance = Infinity;
      for (const belt of world.belts) {
        const d =
          distanceBetween(x, y, belt.centerX, belt.centerY) - belt.radius;
        if (d < beltClearance) beltClearance = d;
      }
      // Syarat keras: semua ambang aman harus terpenuhi.
      if (minAsteroid < SPAWN_SAFE_ASTEROID_DISTANCE) continue;
      if (minPlanet < SPAWN_SAFE_PLANET_CLEARANCE) continue;
      if (minStation < 400) continue;
      if (gateDistance < 250) continue;
      if (beltClearance < 450) continue;
      const score = Math.min(minAsteroid, minPlanet, minStation);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y, nearestAsteroidDistance: minAsteroid, nearestPlanetClearance: minPlanet };
      }
    }
  }
  // Fallback deterministik (tidak pernah terjadi dengan tata letak ini):
  // pusat dunia, yang sengaja dijauhkan dari kedua sabuk.
  if (!best) {
    return {
      x: WORLD_CENTER,
      y: WORLD_CENTER,
      nearestAsteroidDistance: 0,
      nearestPlanetClearance: 0,
    };
  }
  return best;
}

/** Bangun seluruh dunia sektor Lumen dari seed tetap. */
export function createWorld() {
  const rng = mulberry32(WORLD_SEED);

  // --- Planet: tiga cincin di sekitar pusat, sudut disebar agar tidak berdesakan.
  const ringRadii = [950, 1750, 2500];
  const ringCounts = [3, 3, 2];
  const ringBaseAngles = [
    [60, 180, 300],
    [0, 120, 240],
    [15, 195],
  ];
  const planets = [];
  let planetIndex = 0;
  for (let ring = 0; ring < 3; ring++) {
    for (let slot = 0; slot < ringCounts[ring]; slot++) {
      const def = PLANET_DEFINITIONS[planetIndex];
      const angleDeg = ringBaseAngles[ring][slot] + (rng() - 0.5) * 20;
      const angle = (angleDeg * Math.PI) / 180;
      const radius = 90 + rng() * 130;
      const x = WORLD_CENTER + Math.cos(angle) * ringRadii[ring];
      const y = WORLD_CENTER + Math.sin(angle) * ringRadii[ring];
      // Fitur permukaan prosedural: kawah, danau, atau pita awan.
      const surfaceFeatures = [];
      const featureCount = 5 + Math.floor(rng() * 5);
      for (let i = 0; i < featureCount; i++) {
        surfaceFeatures.push({
          angle: rng() * Math.PI * 2,
          distance: rng() * 0.72,
          size: 0.05 + rng() * 0.14,
          kind: rng() < 0.5 ? 'crater' : rng() < 0.75 ? 'lake' : 'cloud',
        });
      }
      planets.push({
        id: planetIndex,
        name: def.name,
        kind: def.kind,
        x,
        y,
        radius,
        baseColor: def.baseColor,
        darkColor: def.darkColor,
        lightColor: def.lightColor,
        atmosphere: def.atmosphere,
        description: def.description,
        surfaceFeatures,
        discovered: false,
      });
      planetIndex++;
    }
  }

  // --- Stasiun (posisi tetap, jauh dari planet dan sabuk).
  const stations = STATION_DEFINITIONS.map((def, index) => ({
    id: index,
    name: def.name,
    x: def.x,
    y: def.y,
    radius: 46,
    dockRadius: 150,
    greeting: def.greeting,
  }));

  // --- Sabuk asteroid + asteroid yang mengorbit.
  const belts = [];
  const asteroids = [];
  for (const beltDef of BELT_DEFINITIONS) {
    belts.push({
      name: beltDef.name,
      centerX: beltDef.centerX,
      centerY: beltDef.centerY,
      radius: beltDef.radius,
    });
    for (let i = 0; i < beltDef.count; i++) {
      asteroids.push({
        beltName: beltDef.name,
        beltCenterX: beltDef.centerX,
        beltCenterY: beltDef.centerY,
        orbitRadius: beltDef.radius * (0.55 + rng() * 0.45),
        orbitAngle: rng() * Math.PI * 2,
        orbitSpeed: (rng() - 0.5) * 0.04,
        size: 10 + rng() * 24,
        rotation: rng() * Math.PI * 2,
        rotationSpeed: (rng() - 0.5) * 1.2,
        // Sudut-sudut poligon abu-abu yang berotasi.
        vertices: Array.from({ length: 8 }, () => 0.7 + rng() * 0.5),
      });
    }
  }

  // --- Relik Bintang (6): lima di ruang terbuka, satu di balik gerbang nebula.
  const relicSpots = [
    { x: planets[0].x + planets[0].radius + 260, y: planets[0].y - 120 },
    {
      x: BELT_DEFINITIONS[0].centerX + Math.cos(4.36) * BELT_DEFINITIONS[0].radius * 0.9,
      y: BELT_DEFINITIONS[0].centerY + Math.sin(4.36) * BELT_DEFINITIONS[0].radius * 0.9,
    },
    { x: planets[2].x - planets[2].radius - 240, y: planets[2].y + 140 },
    { x: planets[3].x + planets[3].radius + 280, y: planets[3].y + 60 },
    { x: 3600, y: 3900 },
    { x: NEBULA_GATE.centerX + 60, y: NEBULA_GATE.centerY - 40 },
  ];
  const relics = RELIC_DEFINITIONS.map((def, index) => ({
    id: index,
    name: def.name,
    note: def.note,
    x: relicSpots[index].x,
    y: relicSpots[index].y,
    radius: 40,
    collected: false,
    insideNebulaGate: index === 5,
  }));

  // --- Derelict (12): posisi acak dengan jarak minimum dari semua yang penting.
  const derelicts = [];
  let guard = 0;
  while (derelicts.length < 12 && guard < 4000) {
    guard++;
    const x = 600 + rng() * (WORLD_SIZE - 1200);
    const y = 600 + rng() * (WORLD_SIZE - 1200);
    let ok = true;
    for (const planet of planets) {
      if (distanceBetween(x, y, planet.x, planet.y) < planet.radius + 220) ok = false;
    }
    for (const station of stations) {
      if (distanceBetween(x, y, station.x, station.y) < 320) ok = false;
    }
    for (const belt of belts) {
      if (distanceBetween(x, y, belt.centerX, belt.centerY) < belt.radius + 220) ok = false;
    }
    if (distanceBetween(x, y, NEBULA_GATE.centerX, NEBULA_GATE.centerY) < NEBULA_GATE.radius + 220) {
      ok = false;
    }
    for (const other of derelicts) {
      if (distanceBetween(x, y, other.x, other.y) < 320) ok = false;
    }
    if (!ok) continue;
    const index = derelicts.length;
    const isVostok = DERELICT_NAMES[index] === 'Vostok-9';
    derelicts.push({
      id: index,
      name: DERELICT_NAMES[index],
      x,
      y,
      radius: 70,
      salvaged: false,
      // Vostok-9 adalah satu-satunya sumber Ion Drive + 40 kredit.
      creditReward: isVostok ? 40 : 10 + Math.floor(rng() * 21),
      grantsIonDrive: isVostok,
      flavor: isVostok
        ? 'bangkai kapal riset tua — intinya masih hangat'
        : 'rongsokan mengambang — masih ada yang bisa diselamatkan',
    });
  }

  const world = {
    seed: WORLD_SEED,
    size: WORLD_SIZE,
    center: WORLD_CENTER,
    planets,
    stations,
    belts,
    asteroids,
    relics,
    derelicts,
    nebulaGate: NEBULA_GATE,
    spawn: null,
  };
  world.spawn = findSafeSpawnPoint(world);
  return world;
}
