// world.js — deterministic seeded world generation for Lumen Drift.
// Seed tetap 20261204: dunia yang sama setiap run, screenshot deterministik.

export const WORLD_SEED = 20261204;
export const WORLD_SIZE = 6000;
export const WORLD_HALF = WORLD_SIZE / 2;

/** Mulberry32: small deterministic PRNG, seeded once per world build. */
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

/** Random helper bound to one rng: range, pick, integer. */
function makeRand(rng) {
  return {
    range: (min, max) => min + rng() * (max - min),
    int: (min, max) => Math.floor(min + rng() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(rng() * arr.length)],
  };
}

const PLANET_SPECS = [
  { name: 'Aurelia', color: '#e8a34c', glow: '#ffcf8a', desc: 'Gurun emas yang berkilau di bawah dua matahari kembar.' },
  { name: 'Thalassa', color: '#3f8fd2', glow: '#7dc4ff', desc: 'Lautan luas tanpa daratan — badai biru tak pernah reda.' },
  { name: 'Emberfall', color: '#c65a3a', glow: '#ff9a6a', desc: 'Gunung berapi aktif memuntahkan cahaya dari kawahnya.' },
  { name: 'Nixara', color: '#9db8d6', glow: '#d6ecff', desc: 'Dunia es yang sunyi; aurora menari di atas kutubnya.' },
  { name: 'Solenne', color: '#d8b25e', glow: '#ffe9a8', desc: 'Sabana kering raksasa dengan cincin debu tipis.' },
  { name: 'Cindral', color: '#8a5f9e', glow: '#c79ae0', desc: 'Kabut ungu menutupi kota-kota kuno yang telah lama mati.' },
  { name: 'Ostrova', color: '#5fae7a', glow: '#9fe8b8', desc: 'Hutan lebat menutupi seluruh permukaan planet ini.' },
  { name: 'Halcyon', color: '#d27a5e', glow: '#ffb08a', desc: 'Karat merah dan lembah dalam — bekas tambang para pendahulu.' },
];

const RELIC_NAMES = [
  'Relik Fajar', 'Relik Pasang', 'Relik Gema',
  'Relik Senja', 'Relik Pusaka', 'Relik Nebula',
];

const DERELICT_NAMES = [
  'Vostok-9', 'Kestrel-2', 'Meridian-7', 'Halcyon-4', 'Orion-11',
  'Lumen-3', 'Pioneer-8', 'Argus-5', 'Selene-6', 'Triton-1',
  'Vega-12', 'Callisto-10',
];

/**
 * generateWorld builds the whole sector: 8 planets, 3 stations, 2 asteroid
 * belts, 6 relic sites (one behind the nebula gate), 12 derelicts and the
 * background starfield. Pure function of WORLD_SEED.
 */
export function generateWorld() {
  const rng = mulberry32(WORLD_SEED);
  const rand = makeRand(rng);
  const cx = WORLD_HALF;
  const cy = WORLD_HALF;

  // --- planets: spread on a ring around the sector centre, jittered ---
  const planets = PLANET_SPECS.map((spec, i) => {
    const angle = (i / PLANET_SPECS.length) * Math.PI * 2 + rand.range(-0.22, 0.22);
    const dist = rand.range(950, 2350);
    return {
      id: `planet-${i}`,
      kind: 'planet',
      name: spec.name,
      color: spec.color,
      glow: spec.glow,
      desc: spec.desc,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      radius: rand.int(64, 138),
      discovered: false,
    };
  });

  // --- stations: one near spawn, two deeper in the sector ---
  const stations = [
    { id: 'station-0', kind: 'station', name: 'Stasiun Meridian', x: 3180, y: 2870, radius: 46, discovered: false,
      desc: 'Stasiun dagang Meridian — isi ulang fuel dan perbaiki hull di sini.' },
    { id: 'station-1', kind: 'station', name: 'Stasiun Halcyon Gate', x: 1450, y: 4300, radius: 46, discovered: false,
      desc: 'Pos terdepan dekat gerbang nebula — terakhir sebelum wilayah gelap.' },
    { id: 'station-2', kind: 'station', name: 'Stasiun Vostok', x: 4650, y: 1500, radius: 46, discovered: false,
      desc: 'Stasiun salvage tua; para pilot bilang suaranya masih menyala.' },
  ];

  // --- asteroid belts: two annuli of tumbling rocks ---
  const beltCenters = [
    { x: 2100, y: 2100, inner: 320, outer: 720 },
    { x: 4200, y: 4200, inner: 300, outer: 680 },
  ];
  const asteroids = [];
  beltCenters.forEach((belt, bi) => {
    const count = 46;
    for (let i = 0; i < count; i++) {
      const a = rand.range(0, Math.PI * 2);
      const d = rand.range(belt.inner, belt.outer);
      asteroids.push({
        id: `asteroid-${bi}-${i}`,
        kind: 'asteroid',
        belt: bi,
        x: belt.x + Math.cos(a) * d,
        y: belt.y + Math.sin(a) * d,
        radius: rand.int(9, 24),
        rot: rand.range(0, Math.PI * 2),
        spin: rand.range(-0.6, 0.6),
        vx: 0, vy: 0,
      });
    }
  });

  // --- relics: five in open space, the sixth inside the nebula gate ---
  const relicSpots = [
    { x: 1250, y: 1250 }, { x: 4900, y: 2900 }, { x: 2900, y: 5100 },
    { x: 900, y: 3900 }, { x: 5100, y: 5100 },
  ];
  const relics = RELIC_NAMES.map((name, i) => {
    const gated = i === 5;
    const spot = gated ? { x: 5450, y: 550 } : relicSpots[i];
    return {
      id: `relic-${i}`,
      kind: 'relic',
      name,
      x: spot.x,
      y: spot.y,
      radius: 26,
      gated,
      collected: false,
      discovered: false,
      pulse: rand.range(0, Math.PI * 2),
    };
  });

  // --- nebula gate: a violet storm wall around the sixth relic ---
  const nebulaGate = {
    id: 'nebula-gate',
    kind: 'gate',
    name: 'Gerbang Nebula',
    x: 5450,
    y: 550,
    radius: 520,
    discovered: false,
    desc: 'Badai nebula ungu — hanya kapal ber-Ion Drive yang bisa menembusnya.',
  };

  // --- derelicts: 12 wrecks; Vostok-9 hides the Ion Drive artifact ---
  const derelicts = DERELICT_NAMES.map((name, i) => {
    const angle = rand.range(0, Math.PI * 2);
    const dist = rand.range(700, 2600);
    const isIonDrive = name === 'Vostok-9';
    return {
      id: `derelict-${i}`,
      kind: 'derelict',
      name,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      radius: 20,
      discovered: false,
      salvaged: false,
      givesIonDrive: isIonDrive,
      credits: isIonDrive ? 40 : rand.int(20, 60),
      desc: isIonDrive
        ? 'Bangkai kapal riset — di dalamnya ada artefak Ion Drive yang masih menyala.'
        : 'Bangkai kapal tua yang hanyut; mungkin ada salvage berharga di dalamnya.',
    };
  });

  // --- background starfield: 3 parallax layers ---
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand.range(0, WORLD_SIZE),
        y: rand.range(0, WORLD_SIZE),
        layer,
        size: [1, 1.6, 2.4][layer] * rand.range(0.7, 1.3),
        twinkle: rand.range(0, Math.PI * 2),
        warm: rng() < 0.22,
      });
    }
  }

  // --- nebula blobs: soft violet/teal clouds, fixed by seed ---
  const nebulas = [];
  const nebulaColors = ['#6b4fa1', '#2a9d8f', '#5a3d8a', '#2f7f7a', '#7a5fb0'];
  for (let i = 0; i < 14; i++) {
    nebulas.push({
      x: rand.range(300, WORLD_SIZE - 300),
      y: rand.range(300, WORLD_SIZE - 300),
      radius: rand.range(320, 640),
      color: nebulaColors[i % nebulaColors.length],
      alpha: rand.range(0.05, 0.11),
    });
  }

  return {
    seed: WORLD_SEED,
    size: WORLD_SIZE,
    spawn: { x: 3000, y: 3000 },
    planets,
    stations,
    asteroids,
    beltCenters,
    relics,
    nebulaGate,
    derelicts,
    stars,
    nebulas,
  };
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Nearest uncollected relic to a point, or null when all are collected. */
export function nearestRelic(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const relic of world.relics) {
    if (relic.collected) continue;
    const d = distance(x, y, relic.x, relic.y);
    if (d < bestDist) {
      bestDist = d;
      best = relic;
    }
  }
  return best ? { relic: best, distance: bestDist } : null;
}

/** Nearest station to a point (for the stranded check). */
export function nearestStation(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const station of world.stations) {
    const d = distance(x, y, station.x, station.y);
    if (d < bestDist) {
      bestDist = d;
      best = station;
    }
  }
  return { station: best, distance: bestDist };
}
