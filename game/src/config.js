// config.js — every tunable number of STELLAR DRIFT in one place.
// The sector is the Vela Reach: 12 star systems, 36 planets, 24 survey targets.
// All art is procedural (canvas gradients + seeded shapes); no external assets.

export const GAME = {
  title: 'STELLAR DRIFT',
  subtitle: 'Grand Survey of the Vela Reach',
  seed: 7,
  systemsCount: 12,
  planetsCount: 36,
  surveyTargets: 24,
  winScoreBonus: 500,
};

export const VIEW = { width: 1280, height: 720 };

// Fuel: the route decision. Thrust burns fuel, warp burns a lump sum, scooping
// at a gas giant refills slowly for free, stations sell fuel.
export const FUEL = {
  max: 100,
  start: 82,
  thrustPerSec: 2.6,      // full thrust burn
  thrustEfficiency: [1.0, 0.82, 0.66, 0.52], // per engine tier 0..3
  warpBase: 14,           // + per unit of sector distance
  warpPerDist: 2.2,
  scoopPerSec: 6,
  stationPrice: 2,        // credits per unit of fuel
  distressCost: 120,      // credits lost when rescued out of fuel
};

// Ship physics: Newtonian drift. Thrust accelerates, there is no auto-brake
// except a light drag so the ship stays controllable.
export const SHIP = {
  accel: [150, 185, 225, 270],   // px/s^2 per engine tier
  turnRate: 3.4,                 // rad/s
  drag: 0.12,                    // 1/s velocity damping
  brake: 120,                    // px/s^2 when holding S / Down
  radius: 14,
  hullMax: [100, 130, 165, 200], // per hull tier
  cargoMax: [40, 60, 85, 120],   // ore units per cargo tier
};

// Scanner: range and survey speed grow with the scanner track.
export const SCAN = {
  range: [190, 260, 340, 430],
  surveySeconds: [6, 4.5, 3.2, 2.2],
  surveyReward: 45,      // credits per surveyed planet
  anomalyReward: 90,
  discoveryScore: 25,    // score points per codex entry
};

// Economy: ore mined from asteroids, sold at stations whose prices differ.
export const TRADE = {
  oreBasePrice: 6,
  priceSpread: 0.45,     // station price = base * (1 ± spread)
  orePerRock: 3,         // ore units per asteroid destroyed
  droneOreDrop: 5,
};

// Ship upgrades: 3 tracks x 3 tiers = 9 upgrades. Costs rise per tier.
export const UPGRADES = [
  { id: 'engine1', track: 'engine', tier: 1, name: 'Ion Thruster Mk II', cost: 180, desc: '+23% thrust, -18% fuel burn' },
  { id: 'engine2', track: 'engine', tier: 2, name: 'Ion Thruster Mk III', cost: 420, desc: '+22% thrust, -20% fuel burn' },
  { id: 'engine3', track: 'engine', tier: 3, name: 'Fusion Torch Drive', cost: 900, desc: '+20% thrust, -21% fuel burn' },
  { id: 'scanner1', track: 'scanner', tier: 1, name: 'Long-Range Array', cost: 160, desc: 'Scan range 190 → 260' },
  { id: 'scanner2', track: 'scanner', tier: 2, name: 'Deep-Field Array', cost: 380, desc: 'Scan range 260 → 340, faster survey' },
  { id: 'scanner3', track: 'scanner', tier: 3, name: 'Quantum Survey Suite', cost: 850, desc: 'Scan range 340 → 430, survey in 2.2s' },
  { id: 'cargo1', track: 'cargo', tier: 1, name: 'Reinforced Hull', cost: 150, desc: 'Hull 100 → 130, cargo 40 → 60' },
  { id: 'cargo2', track: 'cargo', tier: 2, name: 'Ablative Plating', cost: 360, desc: 'Hull 130 → 165, cargo 60 → 85' },
  { id: 'cargo3', track: 'cargo', tier: 3, name: 'Titanium Monocoque', cost: 800, desc: 'Hull 165 → 200, cargo 85 → 120' },
];

// Contracts: 6 mission offers, posted at stations. Each names a concrete goal
// AND a deadline window: the clock starts when the contract is accepted
// (deadline = Sol at accept + window). Finishing after the deadline pays
// nothing — the contract expires — so a fast route and a rich route are a
// real trade-off, not just an early-bonus nudge. Windows are generous for
// nearby work and tight for far work: the 24-planet sweep gets the longest.
export const MISSIONS = [
  { id: 'm1', name: 'Ocean Worlds Census', goal: 'Survey 3 ocean worlds', type: 'survey', kind: 'ocean', count: 3, reward: 320, window: 12 },
  { id: 'm2', name: 'Ore Run: Kestrel Dock', goal: 'Deliver 24 ore to any station', type: 'deliver', count: 24, reward: 300, window: 14 },
  { id: 'm3', name: 'Anomaly Charting', goal: 'Chart 2 spatial anomalies', type: 'anomaly', count: 2, reward: 380, window: 12 },
  { id: 'm4', name: 'Ringed Giants', goal: 'Survey 2 ringed giants', type: 'survey', kind: 'ringed', count: 2, reward: 340, window: 12 },
  { id: 'm5', name: 'Pirate Sweep', goal: 'Destroy 3 pirate drones', type: 'kill', count: 3, reward: 360, window: 16 },
  { id: 'm6', name: 'Full Sector Sweep', goal: 'Survey 8 planets anywhere', type: 'survey', kind: 'any', count: 8, reward: 520, window: 24 },
];

// Time cost of travel: one warp hop takes 0.4 Sol of transit time, so a
// 3-hop route to the Deep Reach costs ~1.2 Sol before the first scan.
export const WARP_SOL = 0.4;

// A charted slingshot lane stays open for 6 Sol after the discovery that
// charted it; after that the lane collapses and the discount is gone.
export const SLINGSHOT_EXPIRY_SOL = 6;

// System climates: each depth band of the sector has its own weather and
// sky, so travelling far feels like entering new territory, not just a
// system with a bigger bonus. Storms slow surveys (scanFactor multiplies
// survey seconds) and feed solar flares (flareMult multiplies flare rate).
export const CLIMATES = {
  calm:  { key: 'calm',  name: 'Calm Expanse', sky: 'rgba(64, 110, 200, 0.10)', particle: 'dust',  scanFactor: 1.0,  flareMult: 1.0 },
  breeze:{ key: 'breeze', name: 'Trade Winds', sky: 'rgba(60, 170, 160, 0.10)', particle: 'dust',  scanFactor: 1.0,  flareMult: 1.0 },
  storm: { key: 'storm', name: 'Ion Storms',   sky: 'rgba(122, 95, 208, 0.14)', particle: 'rain',  scanFactor: 1.25, flareMult: 1.5 },
  ember: { key: 'ember', name: 'Ember Reaches',sky: 'rgba(214, 84, 42, 0.12)',  particle: 'ember', scanFactor: 1.15, flareMult: 1.2 },
  gale:  { key: 'gale',  name: 'Void Gale',    sky: 'rgba(90, 60, 180, 0.16)',  particle: 'snow',  scanFactor: 1.35, flareMult: 1.8 },
};

// Climate per lane-depth from Kestrel (system 0): the home system is calm,
// the near ring is breezy, and the Deep Reach is storm, ember or gale.
export const CLIMATE_BY_DEPTH = ['calm', 'breeze', 'storm', 'ember', 'gale'];

// Hazards.
export const HAZARDS = {
  flareWarnSeconds: 8,   // warning before a solar flare hits
  flareDps: 6,           // hull damage per second during a flare (halved in station shadow)
  pirateInterval: [55, 95], // seconds between pirate spawns (random in range)
  droneHull: 30,
  droneShotDps: 9,
};

// Planet kinds with palette + survey flavour. 36 planets across 12 systems.
export const PLANET_KINDS = {
  ocean:   { label: 'Ocean World',   colors: ['#1d6fb8', '#2f9be8', '#7fd4ff'], weight: 4 },
  desert:  { label: 'Desert World',  colors: ['#c98a3d', '#e0aa5e', '#f2d194'], weight: 4 },
  jungle:  { label: 'Jungle World',  colors: ['#2f7d4f', '#4da96b', '#a5d68a'], weight: 3 },
  ice:     { label: 'Ice World',     colors: ['#bfe3f2', '#8fc8e8', '#e8f6ff'], weight: 3 },
  volcanic:{ label: 'Volcanic World',colors: ['#8c2f1d', '#d6542a', '#ffb347'], weight: 3 },
  gas:     { label: 'Gas Giant',     colors: ['#c9a25e', '#e8c87f', '#f7e3ae'], weight: 3, ringed: true },
  ringed:  { label: 'Ringed Giant',  colors: ['#b98a4e', '#d9b078', '#f0d6a0'], weight: 2, ringed: true },
  crystal: { label: 'Crystal World', colors: ['#7a5fd0', '#a78bfa', '#e0d4ff'], weight: 2 },
  barren:  { label: 'Barren Rock',   colors: ['#8a8f98', '#b0b6bf', '#d7dbe0'], weight: 3 },
  storm:   { label: 'Storm World',   colors: ['#5e6bb8', '#8a97e0', '#c3ccff'], weight: 2 },
};

// Discovery flavour lines for the Codex (40 entries: 36 planets + 4 anomalies).
export const CODEX_FLAVOUR = [
  'Microbial mats bloom in the twilight shallows.',
  'Ancient riverbeds braid across the equator.',
  'Auroras dance over a methane sea.',
  'A derelict probe from a forgotten launch drifts here.',
  'Silicate spires sing when the wind crosses them.',
  'Subsurface oceans vent through geyser fields.',
  'Fossil reefs remember a warmer age.',
  'The magnetosphere hums at 41 hertz.',
  'Glass dunes stretch to every horizon.',
  'A black monolith reflects no light at all.',
  'Ion squalls comb the upper atmosphere into ribbons.',
  'Ember ash falls like slow snow over the night side.',
  'The void gale sings through the magnetosphere.',
];

// Planet weather phrases: what the local sky is doing right now, from the
// system's climate crossed with the planet kind. Shown on the scan target
// and logged with each discovery, so weather is a named fact of the world.
export const KIND_WEATHER = {
  ocean: 'Rain squalls cross the open sea',
  desert: 'Dust devils walk the dunes',
  jungle: 'Monsoon rain drums the canopy',
  ice: 'Diamond dust glitters in still air',
  volcanic: 'Ash plumes tower over the caldera',
  gas: 'Storm bands churn at 400 km/h',
  ringed: 'Ring ice glints in the sunlight',
  crystal: 'Prism light fractures the haze',
  barren: 'Thin wind scours the regolith',
  storm: 'Lightning walks the cloud decks',
};

// Key bindings (also shown on the help strip).
export const KEYS = {
  thrust: ['ArrowUp', 'KeyW'],
  brake: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  scan: ['KeyE'],
  fire: ['Space'],
  map: ['KeyM'],
  codex: ['KeyC'],
  dock: ['KeyF'],
  help: ['KeyH'],
};
