// shots.js — scripted states for the 4 screenshots (?shot=play|scan|map|end).
// Each shot sets the game to a dense, readable moment, then main.js runs a
// fixed number of simulation ticks and renders exactly one frame, so the
// capture is deterministic: same seed, same pixels.

import { SCAN } from './config.js';
import { recordDiscovery, recordAnomaly, findNextTarget } from './scan.js';
import { acceptMission } from './economy.js';
import { rollSurveyIntel } from './discovery.js';
import { estimateRoute } from './route.js';

function fillLog(state, lines) {
  state.log = lines.map((text, i) => ({ text, hot: i === lines.length - 1, t: state.sol }));
}

function seedCodex(state, count, skipId) {
  const planets = [];
  for (const s of state.sector.systems) for (const p of s.planets) planets.push(p);
  let done = 0;
  for (let i = 0; i < planets.length && done < count; i++) {
    const p = planets[i];
    if (p.id === skipId) continue;
    if (!p.surveyed) {
      p.surveyed = true;
      recordDiscovery(state.codex, p, 45, 1 + done * 0.4);
      state.economy.score += 45 + SCAN.discoveryScore;
      state.economy.credits += 45;
      done++;
    }
  }
}

export function applyShot(state, name, api) {
  const ship = state.ship;
  const eco = state.economy;
  const sys = state.system;
  const planet = sys.planets[1]; // a mid-orbit planet to stage around
  state.flare = { warn: 0, active: false, timer: 9999 };
  state.pirateTimer = 9999;
  state.docked = false;
  state.mapOpen = false;

  if (name === 'play') {
    // Densest gameplay frame: ship mid-flight beside a ringed planet, belt
    // rocks around, ore floating, a pirate drone closing in, HUD full.
    state.systemIndex = 0;
    state.system = state.sector.systems[0];
    const ringed = state.system.planets.find((p) => p.ringed) || state.system.planets[0];
    // Stage the ship well left of the ringed planet, nose toward it, so
    // the engine trail crosses the left half of the frame (the old staging
    // left the lower-left corner empty dark space).
    ship.x = ringed.x - 380;
    ship.y = ringed.y + 140;
    ship.vx = 90; ship.vy = -40;
    ship.angle = Math.atan2(ringed.y - ship.y, ringed.x - ship.x);
    ship.fuel = 62;
    ship.hull = 84;
    ship.thrusting = true;
    for (let i = 0; i < 14; i++) {
      ship.trail.push({ x: ship.x - i * 9 - Math.random() * 4, y: ship.y + i * 4, life: 0.5 - i * 0.03 });
    }
    eco.credits = 1240;
    eco.ore = 18;
    seedCodex(state, 9);
    // Stage the discovery intel too, so the cover proves a discovery
    // changes the next move: the HUD INTEL line + this log line name the
    // slingshot lane the last survey charted. The next target comes from
    // the same shared selector the runtime uses (scan.js findNextTarget).
    // Set the Sol BEFORE rolling the intel: the lane's 6-Sol expiry is
    // stamped from the Sol at chart time, so the log ("Sol 3.3") and the
    // HUD ("expires Sol 9.3") must agree.
    state.sol = 3.3;
    const nextPlanet = findNextTarget(state.sector);
    const intelText = rollSurveyIntel(state, nextPlanet || null);
    state.economy.upgradesOwned.add('engine1');
    state.economy.upgradesOwned.add('scanner1');
    state.upgrades = { engine: 1, scanner: 1, cargo: 0 };
    state.hullMax = 100; state.cargoMax = 40;
    state.pickups = [
      { x: ship.x + 90, y: ship.y - 60, vx: 0, vy: 0, seed: 1.2 },
      { x: ship.x + 130, y: ship.y + 30, vx: 0, vy: 0, seed: 2.4 },
      { x: ship.x + 60, y: ship.y + 90, vx: 0, vy: 0, seed: 3.1 },
    ];
    state.drones = [{
      x: ship.x + 420, y: ship.y - 160, vx: -30, vy: 20, angle: 2.6,
      hp: 22, maxHp: 30, shots: [], fireTimer: 1.2,
    }];
    state.sol = 3.4;
    fillLog(state, [
      `Sol 1.2 — Surveyed ${sys.planets[0].name} (${sys.planets[0].label}) +45 CR`,
      'Sol 1.8 — Mined 3 ore from belt rock',
      'Sol 2.3 — Charted spatial anomaly +90 CR',
      'Sol 2.9 — Contract accepted: Ocean Worlds Census',
      'Sol 3.1 — Sold 12 ore at Kestrel Dock +84 CR',
      `Sol 3.3 — ${intelText}`,
      'Sol 3.4 — Pirate drone on scope — weapons hot',
    ]);
    // Objective is set at the end of applyShot from the real target count,
    // so the HUD (6/24) and the objective strip can never disagree.
  } else if (name === 'scan') {
    // Scan answering: progress ring on an exotic world, codex open.
    const crystal = sys.planets.find((p) => p.kind === 'crystal') || sys.planets[2];
    ship.x = crystal.x - crystal.radius - 150;
    ship.y = crystal.y + 40;
    ship.vx = 0; ship.vy = 0;
    ship.angle = 0;
    ship.fuel = 71;
    ship.hull = 100;
    eco.credits = 860;
    eco.ore = 7;
    seedCodex(state, 6, crystal.id);
    state.survey = { target: crystal, progress: 0.58 };
    state.scanTarget = crystal;
    state.sol = 2.1;
    // No panel here: the shot must show the gameplay — the scan ring, the
    // planet and the HUD — not a modal covering it.
    fillLog(state, [
      `Sol 0.8 — Surveyed ${sys.planets[0].name} (${sys.planets[0].label}) +45 CR`,
      `Sol 1.4 — ${crystal.label} detected — rare biosigns`,
      `Sol 2.1 — SCANNING ${crystal.name}… hold steady`,
    ]);
    state.objective = `Scanning ${crystal.name} — ${crystal.label} · 58%`;
  } else if (name === 'map') {
    // Sector map open with the full route preview: hover Tarn (Deep Reach,
    // 3 hops from Kestrel) shows the whole route — hops, total fuel,
    // transit Sols, survey reward waiting there, slingshot discount — plus
    // the climate of every system and the live contract deadline. This is
    // the shot that proves the R5 map work; the station panel (trade /
    // upgrades / contracts) is still in the game and the credits + ore in
    // the play shot prove the economy runs.
    state.systemIndex = 0;
    state.system = state.sector.systems[0];
    const ringed = state.system.planets.find((p) => p.ringed) || state.system.planets[0];
    ship.x = ringed.x - 380;
    ship.y = ringed.y + 140;
    ship.vx = 0; ship.vy = 0;
    ship.angle = 0;
    ship.fuel = 62;
    ship.hull = 84;
    eco.credits = 1240;
    eco.ore = 18;
    seedCodex(state, 9);
    // Contract accepted at Sol 3.4: Ocean Worlds Census, 12-Sol window, so
    // the map footer reads "due Sol 15.4 (12.0 Sol left)".
    acceptMission(eco, 'm1', 3.4);
    state.economy.missions[0].progress = 1;
    // Slingshot lane to Tarn (Deep Reach) charted at Sol 3.3, 2 uses left,
    // expiring Sol 9.3 — the gold dashed lane on the map names it.
    state.intel.slingshotTo = 3;
    state.intel.slingshotName = 'Tarn';
    state.intel.slingshotUses = 2;
    state.intel.slingshotGrantedSol = 3.3;
    state.intel.slingshotExpirySol = 9.3;
    state.intel.depositSystem = 5;
    state.intel.depositName = 'Mire';
    state.economy.upgradesOwned.add('engine1');
    state.economy.upgradesOwned.add('scanner1');
    state.upgrades = { engine: 1, scanner: 1, cargo: 0 };
    state.hullMax = 100; state.cargoMax = 40;
    state.sol = 3.4;
    state.mapOpen = true;
    state.mapHover = 3; // Tarn — far system, so the preview box shows a multi-hop route, not a single hop
    state.mapHoverRoute = estimateRoute(state, 3);
    fillLog(state, [
      'Sol 3.1 — Sold 12 ore at Kestrel Dock +84 CR',
      'Sol 3.3 — Slingshot lane charted to Tarn (Deep Reach) — surveys there pay +50%, next 2 warps half fuel (expires Sol 9.3)',
      'Sol 3.4 — Contract accepted: Ocean Worlds Census — due Sol 15.4',
    ]);
    state.objective = 'Route to Tarn — 3 hops · survey reward waiting 136 CR';
  } else if (name === 'end') {
    // Grand Survey complete: results screen with the full score breakdown.
    // Survey every target world and log each one in the Codex, so the
    // surveyed count (32/36) and the Codex count (32/40) agree.
    for (const s of state.sector.systems) {
      for (const p of s.planets) {
        if (state.sector.targets.includes(p.id) && !p.surveyed) {
          p.surveyed = true;
          recordDiscovery(state.codex, p, 45, 10 + state.codex.entries.length * 0.3);
        }
      }
    }
    // Eight more worlds surveyed beyond the targets.
    let extra = 0;
    for (const s of state.sector.systems) {
      for (const p of s.planets) {
        if (extra >= 8) break;
        if (!p.surveyed) {
          p.surveyed = true;
          recordDiscovery(state.codex, p, 45, 16 + extra * 0.2);
          extra++;
        }
      }
    }
    eco.credits = 3420;
    eco.ore = 0;
    state.economy.upgradesOwned.add('engine1');
    state.economy.upgradesOwned.add('engine2');
    state.economy.upgradesOwned.add('scanner1');
    state.economy.upgradesOwned.add('scanner2');
    state.economy.upgradesOwned.add('cargo1');
    state.upgrades = { engine: 2, scanner: 2, cargo: 1 };
    state.economy.missions[0].done = true;
    state.economy.missions[0].accepted = true;
    state.economy.missions[2].done = true;
    state.economy.missions[2].accepted = true;
    state.economy.missions[5].done = true;
    state.economy.missions[5].accepted = true;
    state.economy.score = 3420;
    state.sol = 18.6;
    state.creditsEarned = 3420;
    state.objective = '★ Grand Survey complete — the Vela Reach is mapped!';
    fillLog(state, [
      'Sol 18.1 — Surveyed Nadir II — target 24/24',
      'Sol 18.6 — GRAND SURVEY COMPLETE',
    ]);
    state.over = true;
    api.openResultsSoon = true;
  }
  state.targetsDone = state.sector.systems.reduce((n, s) =>
    n + s.planets.filter((p) => state.sector.targets.includes(p.id) && p.surveyed).length, 0);
  state.surveyedTotal = state.sector.systems.reduce((n, s) =>
    n + s.planets.filter((p) => p.surveyed).length, 0);
  if (name === 'play') {
    // First unsurveyed target, for the objective strip.
    let next = null;
    let nextSys = null;
    outer: for (const s of state.sector.systems) {
      for (const p of s.planets) {
        if (state.sector.targets.includes(p.id) && !p.surveyed) { next = p; nextSys = s; break outer; }
      }
    }
    state.objective = next
      ? `Survey 24 target worlds — ${state.targetsDone}/24 done · next: ${next.name} (${next.label})`
      : 'Survey 24 target worlds — all targets done';
  }
}

export function shotNames() {
  return ['play', 'scan', 'map', 'end'];
}
