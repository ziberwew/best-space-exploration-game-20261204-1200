// world.js — builds the Vela Reach sector: 12 star systems on a sector map,
// each a playable space with a star, 3 planets, and (sometimes) a station,
// an asteroid belt, or a spatial anomaly. Deterministic per seed.

import { GAME, PLANET_KINDS, CLIMATES, CLIMATE_BY_DEPTH, KIND_WEATHER } from './config.js';
import { makeRng } from './random.js';

// Climate for a lane-depth from Kestrel: depth 0 is calm, depth 1 breezy,
// depth 2+ is the Deep Reach weather — storm, ember, then gale at the far
// edge. Depth 5+ stays gale (the table's last band).
export function climateForDepth(depth) {
  const key = CLIMATE_BY_DEPTH[Math.min(depth, CLIMATE_BY_DEPTH.length - 1)];
  return CLIMATES[key];
}

// What the local sky is doing over one planet: its kind's weather, in its
// system's climate. A storm world in the Ion Storms reads differently from
// the same kind in the Calm Expanse.
export function planetWeather(planet, system) {
  const kindLine = KIND_WEATHER[planet.kind] || 'Quiet skies';
  const climate = system.climate ? system.climate.name : 'Calm Expanse';
  return `${kindLine} · ${climate}`;
}

export const SYSTEM_SIZE = 3400; // px, each system's playable square

const SYSTEM_NAMES = [
  'Kestrel', 'Vela Prime', 'Orison', 'Tarn', 'Halcyon', 'Mire',
  'Sable', 'Ithaca', 'Corvus', 'Lumen', 'Pyre', 'Nadir',
];

const STAR_COLORS = ['#ffd9a0', '#fff3c4', '#ffb37a', '#a8d8ff', '#ffc4c4', '#ffe9b0'];

function planetKinds(rng) {
  const entries = Object.entries(PLANET_KINDS).map(([key, v]) => ({ value: key, weight: v.weight }));
  const kinds = [];
  while (kinds.length < 3) {
    const k = rng.weighted(entries);
    if (!kinds.includes(k)) kinds.push(k);
  }
  return kinds;
}

function makeSystem(rng, index) {
  const col = index % 4;
  const row = Math.floor(index / 4);
  const mapX = 120 + col * 260 + rng.range(-24, 24);
  const mapY = 110 + row * 200 + rng.range(-18, 18);
  const cx = SYSTEM_SIZE / 2;
  const cy = SYSTEM_SIZE / 2;
  const kinds = planetKinds(rng);
  const planets = kinds.map((kindKey, slot) => {
    const kind = PLANET_KINDS[kindKey];
    const angle = rng.range(0, Math.PI * 2);
    const orbit = 520 + slot * 430 + rng.range(-60, 60);
    return {
      id: `p${index}-${slot}`,
      name: `${SYSTEM_NAMES[index]} ${['I', 'II', 'III'][slot]}`,
      kind: kindKey,
      label: kind.label,
      colors: kind.colors,
      ringed: !!kind.ringed,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      radius: kindKey === 'gas' || kindKey === 'ringed' ? rng.int(64, 92) : rng.int(34, 58),
      orbit, angle,
      orbitSpeed: rng.range(0.008, 0.02) * (rng.next() < 0.5 ? 1 : -1),
      surveyed: false,
      surveyProgress: 0,
      scoopable: kindKey === 'gas',
      detailSeed: rng.int(1, 99999),
      anomaly: false,
    };
  });
  // Asteroid belt: a ring of rocks between the planets.
  const belt = [];
  const beltRadius = 1150 + rng.range(-80, 80);
  const beltCount = rng.int(26, 34);
  for (let i = 0; i < beltCount; i++) {
    const a = (i / beltCount) * Math.PI * 2 + rng.range(-0.08, 0.08);
    const r = beltRadius + rng.range(-90, 90);
    belt.push({
      id: `a${index}-${i}`,
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      radius: rng.int(9, 20),
      angle: a,
      spin: rng.range(-0.6, 0.6),
      hp: 1,
      ore: 3,
    });
  }
  // Spatial anomaly in ~half the systems: chart it for a bonus discovery.
  const anomaly = rng.next() < 0.55 ? {
    id: `an${index}`,
    x: cx + rng.range(-1300, 1300),
    y: cy + rng.range(-1300, 1300),
    radius: 46,
    charted: false,
    pulse: rng.range(0, Math.PI * 2),
  } : null;
  // Stations: 4 systems have one, always near the first planet.
  const hasStation = [0, 3, 7, 10].includes(index);
  const station = hasStation ? {
    id: `st${index}`,
    name: index === 0 ? 'Kestrel Dock' : `${SYSTEM_NAMES[index]} Station`,
    x: planets[0].x + 260,
    y: planets[0].y - 180,
    radius: 52,
    // station prices differ: the trade decision
    priceFactor: 0.75 + rng.next() * 0.5,
    fuelPrice: 2,
  } : null;
  return {
    index,
    name: SYSTEM_NAMES[index],
    mapX, mapY,
    starColor: STAR_COLORS[index % STAR_COLORS.length],
    starRadius: rng.int(120, 170),
    cx, cy,
    planets, belt, anomaly, station,
  };
}

// Warp lanes: each system links to its grid neighbours (right + down).
function buildLanes(systems) {
  const lanes = [];
  for (const s of systems) {
    const col = s.index % 4;
    const row = Math.floor(s.index / 4);
    if (col < 3) lanes.push([s.index, s.index + 1]);
    if (row < 2) lanes.push([s.index, s.index + 4]);
  }
  return lanes;
}

export function buildSector(seed) {
  const rng = makeRng(seed);
  const systems = [];
  for (let i = 0; i < GAME.systemsCount; i++) systems.push(makeSystem(rng, i));
  const lanes = buildLanes(systems);
  // Depth = lane hops from Kestrel (system 0). Systems at depth >= 2 are
  // the Deep Reach: surveying there pays +50% (see scan.js), so a far
  // trip is a priced decision — cost in fuel and time, paid back in
  // survey value — not just extra travel for a random reward.
  const depth = new Array(systems.length).fill(Infinity);
  depth[0] = 0;
  const queue = [0];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [a, b] of lanes) {
      const next = a === cur ? b : b === cur ? a : null;
      if (next !== null && depth[next] === Infinity) {
        depth[next] = depth[cur] + 1;
        queue.push(next);
      }
    }
  }
  for (const s of systems) {
    s.depth = depth[s.index];
    s.deep = depth[s.index] >= 2;
    // Climate is fixed per system (seeded by the sector), so a return visit
    // finds the same sky — and the map can name it before you travel.
    s.climate = climateForDepth(s.depth);
    for (const p of s.planets) p.weather = planetWeather(p, s);
  }
  // 24 survey targets: the first two planets of every system.
  const targets = [];
  for (const s of systems) for (let i = 0; i < 2; i++) targets.push(s.planets[i].id);
  return { seed, systems, lanes, targets, systemsCount: GAME.systemsCount };
}

export function systemByIndex(sector, index) {
  return sector.systems[index];
}

export function sectorDistance(a, b) {
  const dx = a.mapX - b.mapX;
  const dy = a.mapY - b.mapY;
  return Math.sqrt(dx * dx + dy * dy) / 260; // in lane units
}

export function totalPlanets(sector) {
  return sector.systems.reduce((n, s) => n + s.planets.length, 0);
}
