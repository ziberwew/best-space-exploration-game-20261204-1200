// scan.js — scanner, survey and the Codex of discoveries.
// Hold E (or the SCAN button) inside scanner range of a planet: a progress
// ring fills, then the planet is surveyed — credits, a Codex entry and a log
// line. Surveying changes the next move: surveyed worlds pay, anomalies pay
// more, and missions count them.

import { SCAN, CODEX_FLAVOUR } from './config.js';
import { makeRng } from './random.js';

export function makeCodex(seed) {
  const rng = makeRng(seed * 31 + 5);
  return {
    entries: [], // {planetId, name, kind, label, note, reward, time, weather}
    flavour: rng.shuffle([...CODEX_FLAVOUR]),
    flavourIndex: 0,
  };
}

export function nearestPlanetInRange(ship, system, upgrades) {
  const range = SCAN.range[upgrades.scanner];
  let best = null;
  let bestD = Infinity;
  for (const p of system.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (d < range && d < bestD) { best = p; bestD = d; }
  }
  return best ? { planet: best, distance: bestD, range } : null;
}

export function nearestAnomalyInRange(ship, system, upgrades) {
  if (!system.anomaly || system.anomaly.charted) return null;
  const range = SCAN.range[upgrades.scanner];
  const d = Math.hypot(system.anomaly.x - ship.x, system.anomaly.y - ship.y) - system.anomaly.radius;
  return d < range ? { anomaly: system.anomaly, distance: d, range } : null;
}

// Advance an in-progress survey. Returns the completed planet or null.
// Weather matters: in a storm climate the same survey takes longer
// (survey seconds x the system's climate scanFactor), so the Deep Reach
// pays +50% but also costs more time — the far trip is priced twice.
export function updateSurvey(state, dt) {
  const s = state.survey;
  if (!s || !s.target) return null;
  const climate = state.system && state.system.climate;
  const factor = climate ? climate.scanFactor : 1;
  const need = SCAN.surveySeconds[state.upgrades.scanner] * factor;
  s.progress += dt / need;
  if (s.progress >= 1) {
    const planet = s.target;
    planet.surveyed = true;
    planet.surveyProgress = 1;
    state.survey = null;
    return planet;
  }
  return null;
}

export function startSurvey(state, planet) {
  if (planet.surveyed) return false;
  state.survey = { target: planet, progress: 0 };
  return true;
}

export function cancelSurvey(state) {
  if (state.survey) {
    state.survey.target.surveyProgress = 0;
    state.survey = null;
  }
}

// Record a surveyed planet in the Codex. Returns the entry.
export function recordDiscovery(codex, planet, reward, solTime) {
  const note = codex.flavour[codex.flavourIndex % codex.flavour.length];
  codex.flavourIndex++;
  const entry = {
    planetId: planet.id,
    name: planet.name,
    kind: planet.kind,
    label: planet.label,
    note,
    reward,
    sol: solTime,
    weather: planet.weather || '',
  };
  codex.entries.push(entry);
  return entry;
}

export function recordAnomaly(codex, anomaly, systemName, solTime) {
  const entry = {
    planetId: anomaly.id,
    name: `${systemName} Anomaly`,
    kind: 'anomaly',
    label: 'Spatial Anomaly',
    note: 'A fold in space-time hums with trapped starlight.',
    reward: SCAN.anomalyReward,
    sol: solTime,
  };
  codex.entries.push(entry);
  return entry;
}

export function surveyedCount(sector) {
  let n = 0;
  for (const s of sector.systems) for (const p of s.planets) if (p.surveyed) n++;
  return n;
}

// The ONE target selector, shared by the runtime (main.js) and the
// screenshot staging (shots.js), so the two can never drift apart when
// the rule changes. Returns { planet, system } or null when all 24 are done.
export function findNextTarget(sector) {
  for (const s of sector.systems) {
    for (const p of s.planets) {
      if (sector.targets.includes(p.id) && !p.surveyed) return { planet: p, system: s };
    }
  }
  return null;
}

// Survey reward by system depth: the Deep Reach (2+ lane hops from
// Kestrel) pays +50% per survey, so going far is a priced decision.
export const DEEP_DEPTH = 2;
export const DEEP_MULTIPLIER = 1.5;
export function surveyRewardFor(system) {
  return Math.round(SCAN.surveyReward * (system.deep ? DEEP_MULTIPLIER : 1));
}

export function surveyTargetCount(sector) {
  let n = 0;
  for (const s of sector.systems) {
    for (const p of s.planets) {
      if (sector.targets.includes(p.id) && p.surveyed) n++;
    }
  }
  return n;
}
