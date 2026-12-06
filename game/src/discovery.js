// discovery.js — one module owns what a discovery MEANS for the next move.
// Surveying a world does more than pay credits: it returns intel that
// changes a route decision, and the intel is specific (where, what, how
// much) so the player has a reason to change plan after reading it.
//
// Intel alternates by discovery count, so it is predictable and testable:
//   even discoveries → a rich ore deposit is found in another system's belt
//     (ore collected there is worth double while the intel lasts);
//   odd discoveries → a slingshot lane is charted to the next target's
//     system (the next 2 warps there cost half fuel).
// Intel lasts until it is used up (slingshot: 2 warps) or superseded by a
// newer intel of the same kind. Nothing here is random per run beyond the
// sector itself, so a playthrough can be reasoned about in advance.

import { SLINGSHOT_EXPIRY_SOL } from './config.js';

export function makeIntel() {
  return {
    depositSystem: null,   // system index whose belt ore pays double
    depositName: null,
    slingshotTo: null,     // system index warp costs half to reach
    slingshotName: null,
    slingshotUses: 0,
    slingshotGrantedSol: null, // Sol the lane was charted
    slingshotExpirySol: null,  // Sol the lane collapses if unused
  };
}

// Chart a slingshot lane: half-price warps, 2 uses, and a 6-Sol expiry —
// the lane is a window to use now, not a permanent discount to hoard.
function setSlingshot(state, index, name) {
  state.intel.slingshotTo = index;
  state.intel.slingshotName = name;
  state.intel.slingshotUses = 2;
  state.intel.slingshotGrantedSol = state.sol;
  state.intel.slingshotExpirySol = state.sol + SLINGSHOT_EXPIRY_SOL;
}

// Sweep, called every tick by main.js: a lane past its expiry collapses.
// Returns the lane name that just expired, or null.
export function expireIntel(state) {
  const intel = state.intel;
  if (!intel || intel.slingshotTo === null || intel.slingshotExpirySol === null) return null;
  if (state.sol > intel.slingshotExpirySol) {
    const name = intel.slingshotName;
    intel.slingshotTo = null;
    intel.slingshotName = null;
    intel.slingshotUses = 0;
    intel.slingshotGrantedSol = null;
    intel.slingshotExpirySol = null;
    return name;
  }
  return null;
}

// Roll the intel for a just-surveyed planet. Returns a one-line description
// for the banner and the log, or null when no intel applies.
export function rollSurveyIntel(state, next) {
  const n = state.codex.entries.length; // includes the discovery just made
  if (n % 4 === 3) {
    // Far slingshot: every 4th discovery charts a lane AWAY from the next
    // target, to a deep system with unsurveyed worlds — an alternative
    // destination, not just a discount on the suggested route. The lane
    // pays twice: half-price warps AND Deep Reach survey rates (+50%).
    const deep = state.sector.systems.filter(
      (s) => s.deep && s.planets.some((p) => !p.surveyed)
        && (!next || s.index !== next.system.index),
    );
    const pick = deep.length > 0
      ? deep.sort((a, b) => b.depth - a.depth || a.index - b.index)[0]
      : null;
    if (pick) {
      setSlingshot(state, pick.index, pick.name);
      return `Slingshot lane charted to ${pick.name} (Deep Reach) — surveys there pay +50%, next 2 warps half fuel (expires Sol ${(state.sol + SLINGSHOT_EXPIRY_SOL).toFixed(1)})`;
    }
    // No deep system left: fall through to the next-target slingshot.
  }
  if (n % 2 === 0) {
    // Rich deposit: pick a system that is not the current one, preferring
    // one the player has not fully surveyed yet.
    return rollDeposit(state, n);
  }
  if (next) {
    // A lane to the system you are already in is worthless: if the next
    // target is local, aim the lane at the first target in another system.
    let dest = next.system;
    if (dest.index === state.systemIndex) {
      for (const s of state.sector.systems) {
        if (s.index === state.systemIndex) continue;
        if (s.planets.some((p) => state.sector.targets.includes(p.id) && !p.surveyed)) { dest = s; break; }
      }
    }
    if (dest.index !== state.systemIndex) {
      setSlingshot(state, dest.index, dest.name);
      return `Slingshot lane charted to ${dest.name} — next 2 warps there cost HALF fuel (expires Sol ${(state.sol + SLINGSHOT_EXPIRY_SOL).toFixed(1)})`;
    }
    // Every other target is local: fall back to a rich deposit instead.
    return rollDeposit(state, n);
  }
  return null;
}

function rollDeposit(state, n) {
  const candidates = state.sector.systems.filter(
    (s) => s.index !== state.systemIndex && s.planets.some((p) => !p.surveyed),
  );
  const pick = candidates.length > 0
    ? candidates[n % candidates.length]
    : state.sector.systems[(state.systemIndex + 3) % state.sector.systems.length];
  state.intel.depositSystem = pick.index;
  state.intel.depositName = pick.name;
  return `Rich ore deposit found in the ${pick.name} belt — ore there pays DOUBLE`;
}

// Warp cost after intel: a slingshot halves the cost to its system.
export function warpCostWithIntel(state, targetIndex, baseCost) {
  if (state.intel && state.intel.slingshotTo === targetIndex && state.intel.slingshotUses > 0) {
    return Math.max(1, Math.ceil(baseCost / 2));
  }
  return baseCost;
}

// Called after a successful warp that used a slingshot.
export function consumeSlingshot(state, targetIndex) {
  if (state.intel && state.intel.slingshotTo === targetIndex && state.intel.slingshotUses > 0) {
    state.intel.slingshotUses--;
    if (state.intel.slingshotUses <= 0) {
      state.intel.slingshotTo = null;
      state.intel.slingshotName = null;
      state.intel.slingshotGrantedSol = null;
      state.intel.slingshotExpirySol = null;
    }
    return true;
  }
  return false;
}

// Ore gained per pickup after intel: double in the deposit system.
export function oreGainWithIntel(state) {
  if (state.intel && state.intel.depositSystem === state.systemIndex) return 2;
  return 1;
}

export function intelSummary(state) {
  const parts = [];
  if (state.intel && state.intel.depositSystem !== null) {
    parts.push(`Rich deposit: ${state.intel.depositName} belt (ore ×2)`);
  }
  if (state.intel && state.intel.slingshotTo !== null) {
    const left = state.intel.slingshotExpirySol !== null
      ? `, expires Sol ${state.intel.slingshotExpirySol.toFixed(1)}` : '';
    parts.push(`Slingshot: ${state.intel.slingshotName} (${state.intel.slingshotUses} warp${state.intel.slingshotUses === 1 ? '' : 's'} left, half fuel${left})`);
  }
  return parts.join(' · ');
}
