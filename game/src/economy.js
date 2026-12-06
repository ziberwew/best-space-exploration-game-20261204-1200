// economy.js — credits, ore trading, the 9 ship upgrades and the 6 mission
// contracts. Station prices differ, so where you sell is a decision; the
// upgrade tracks are the long progression arc of the game.

import { TRADE, UPGRADES, MISSIONS, FUEL } from './config.js';

export function makeEconomy() {
  return {
    credits: 120,
    ore: 0,
    upgradesOwned: new Set(),
    // deadline: Sol by which an accepted contract must be finished, set at
    // accept time (Sol at accept + the contract's window). failed: the
    // deadline passed before the goal was met — no reward, no re-accept.
    missions: MISSIONS.map((m) => ({ ...m, accepted: false, done: false, failed: false, progress: 0, deadline: null, acceptedAt: null })),
    score: 0,
  };
}

export function orePriceAt(station) {
  return Math.round(TRADE.oreBasePrice * station.priceFactor);
}

export function sellOre(economy, station) {
  if (economy.ore <= 0) return 0;
  const gained = economy.ore * orePriceAt(station);
  economy.credits += gained;
  economy.ore = 0;
  return gained;
}

export function buyFuel(economy, ship, units) {
  const price = units * FUEL.stationPrice;
  if (economy.credits < price) return 0;
  const room = FUEL.max - ship.fuel;
  const bought = Math.min(units, room, Math.floor(economy.credits / FUEL.stationPrice));
  if (bought <= 0) return 0;
  economy.credits -= bought * FUEL.stationPrice;
  ship.fuel += bought;
  return bought;
}

export function upgradeTier(economy, track) {
  let tier = 0;
  for (const u of UPGRADES) {
    if (u.track === track && economy.upgradesOwned.has(u.id)) tier = Math.max(tier, u.tier);
  }
  return tier;
}

export function nextUpgrade(economy, track) {
  const tier = upgradeTier(economy, track);
  return UPGRADES.find((u) => u.track === track && u.tier === tier + 1) || null;
}

export function buyUpgrade(economy, upgradeId) {
  const def = UPGRADES.find((u) => u.id === upgradeId);
  if (!def || economy.upgradesOwned.has(upgradeId)) return null;
  if (economy.credits < def.cost) return null;
  // A tier can only be bought after the previous tier of its track.
  if (def.tier > 1) {
    const prev = UPGRADES.find((u) => u.track === def.track && u.tier === def.tier - 1);
    if (prev && !economy.upgradesOwned.has(prev.id)) return null;
  }
  economy.credits -= def.cost;
  economy.upgradesOwned.add(upgradeId);
  return def;
}

export function upgradeLevels(economy) {
  return {
    engine: upgradeTier(economy, 'engine'),
    scanner: upgradeTier(economy, 'scanner'),
    cargo: upgradeTier(economy, 'cargo'),
  };
}

// Time is a route cost: a contract finished before Sol 10 pays a +50 CR
// early bonus, so a fast route and a rich route are a real trade-off.
// Each hook returns the mission it completed (with its bonus), or null.
// Completing AFTER the deadline is not a late completion: the contract has
// expired, pays nothing, and is marked failed.
export const EARLY_BONUS_SOL = 10;
export const EARLY_BONUS_CR = 50;

function completeMission(economy, m, sol) {
  if (m.deadline !== null && sol > m.deadline) {
    m.done = false;
    m.failed = true;
    return { name: m.name, reward: 0, bonus: 0, expired: true };
  }
  m.done = true;
  const bonus = sol < EARLY_BONUS_SOL ? EARLY_BONUS_CR : 0;
  economy.credits += m.reward + bonus;
  economy.score += m.reward + bonus;
  return { name: m.name, reward: m.reward, bonus };
}

// Sweep: any accepted contract whose deadline has passed fails now, even
// if the player never opens the station panel again. Returns the names
// that just expired so main.js can log and toast them once.
export function expireMissions(economy, sol) {
  const expired = [];
  for (const m of economy.missions) {
    if (m.accepted && !m.done && !m.failed && m.deadline !== null && sol > m.deadline) {
      m.failed = true;
      expired.push(m.name);
    }
  }
  return expired;
}

// Nearest live deadline, for the HUD line and the map footer:
// { mission, solsLeft } or null when no contract is in progress.
export function nearestDeadline(economy, sol) {
  let best = null;
  for (const m of economy.missions) {
    if (!m.accepted || m.done || m.failed || m.deadline === null) continue;
    if (!best || m.deadline < best.mission.deadline) best = { mission: m, solsLeft: m.deadline - sol };
  }
  return best;
}

// One status string for the station panel, so the UI never re-derives it.
export function missionStatus(m, sol) {
  if (m.done) return '✓ DONE';
  if (m.failed) return '✗ EXPIRED';
  if (m.accepted) {
    const left = m.deadline - sol;
    return left <= 0 ? '✗ EXPIRED' : `IN PROGRESS ${m.progress}/${m.count} · due Sol ${m.deadline.toFixed(1)} (${left.toFixed(1)} Sol left)`;
  }
  return `AVAILABLE · ${m.window} Sol to finish once accepted`;
}

// Mission progress hooks — called by main.js when the named event happens.
export function noteSurvey(economy, planet, sol) {
  for (const m of economy.missions) {
    if (!m.accepted || m.done || m.type !== 'survey') continue;
    if (m.kind === 'any' || planet.kind === m.kind) m.progress++;
    if (m.progress >= m.count) return completeMission(economy, m, sol);
  }
  return null;
}

export function noteAnomaly(economy, sol) {
  for (const m of economy.missions) {
    if (!m.accepted || m.done || m.type !== 'anomaly') continue;
    m.progress++;
    if (m.progress >= m.count) return completeMission(economy, m, sol);
  }
  return null;
}

export function noteKill(economy, sol) {
  for (const m of economy.missions) {
    if (!m.accepted || m.done || m.type !== 'kill') continue;
    m.progress++;
    if (m.progress >= m.count) return completeMission(economy, m, sol);
  }
  return null;
}

export function noteDelivery(economy, station, sol) {
  for (const m of economy.missions) {
    if (!m.accepted || m.done || m.type !== 'deliver') continue;
    if (economy.ore >= m.count) {
      economy.ore -= m.count;
      return completeMission(economy, m, sol);
    }
  }
  return null;
}

export function acceptMission(economy, missionId, sol) {
  const m = economy.missions.find((x) => x.id === missionId);
  if (!m || m.accepted || m.done || m.failed) return false;
  m.accepted = true;
  // The deadline clock starts NOW, not at game start: a contract taken
  // late still gets its full window, and the HUD can show Sol left.
  m.acceptedAt = sol;
  m.deadline = sol + m.window;
  return true;
}

export function activeMissions(economy) {
  return economy.missions.filter((m) => m.accepted && !m.done);
}

export function completedMissions(economy) {
  return economy.missions.filter((m) => m.done);
}
