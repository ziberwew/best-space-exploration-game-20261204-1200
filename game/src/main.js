// main.js — game loop and state machine for STELLAR DRIFT.
// Boots straight into gameplay (no title screen to click through): the ship
// is already flying in Kestrel with an objective banner. ?shot=play|scan|
// station|end renders one deterministic frame for the screenshots.

import { GAME, VIEW, FUEL, SCAN, HAZARDS } from './config.js';
import { buildSector, systemByIndex } from './world.js';
import { makeShip, updateShip, fireShot, fireShotAt, rescueShip, hullMaxFor, cargoMaxFor } from './ship.js';
import { makeCodex, nearestPlanetInRange, nearestAnomalyInRange, updateSurvey, startSurvey, cancelSurvey, recordDiscovery, recordAnomaly, surveyedCount, surveyTargetCount, findNextTarget, surveyRewardFor } from './scan.js';
import { makeEconomy, sellOre, buyFuel, upgradeLevels, noteSurvey, noteAnomaly, noteDelivery, expireMissions } from './economy.js';
import { makeIntel, rollSurveyIntel, consumeSlingshot, expireIntel } from './discovery.js';
import { linkedSystems, warpCostTo, estimateRoute } from './route.js';
import { spawnDrone, updateDrones } from './combat.js';
import { updateFlare, collideWorld } from './hazards.js';
import { makeInput, attachInput, screenToWorld, clearPressed, logicalPoint } from './input.js';
import { drawBackground, drawStar, drawPlanet, drawBelt, drawStation, drawAnomaly, drawShip, drawDrones, drawOrePickups, drawScanRing, drawPulse, drawWeather, drawHud, drawBanner, drawSectorMap } from './render.js';
import { makePanels, showToast, hideAllPanels, openStation, openCodex, openHelp, openResults, rankFor } from './ui.js';
import { sfx, unlockAudio, setClimateAmbience } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || GAME.seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function makeState() {
  const sector = buildSector(SEED);
  const system = systemByIndex(sector, 0);
  const ship = makeShip(system.cx + 420, system.cy + 260);
  const economy = makeEconomy();
  return {
    sector,
    systemIndex: 0,
    system,
    ship,
    economy,
    upgrades: { engine: 0, scanner: 0, cargo: 0 },
    codex: makeCodex(SEED),
    log: [],
    sol: 0,
    survey: null,
    scanTarget: null,
    drones: [],
    pickups: [],
    flare: { warn: 0, active: 0, timer: 70 },
    pirateTimer: 60,
    camera: { x: 0, y: 0 },
    mapOpen: false,
    mapHover: null,
    mapHoverCost: 0,
    mapHoverRoute: null, // full-route preview from route.js, for the map box
    docked: false,
    over: false,
    won: false,
    creditsEarned: 0,
    hullMax: 100,
    cargoMax: 40,
    targetsTotal: sector.targets.length,
    targetsDone: 0,
    surveyedTotal: 0,
    // Codex total is exact, not a round number: every planet + every anomaly
    // in this sector (seed 7: 36 planets + 7 anomalies = 43).
    codexTotal: GAME.planetsCount + sector.systems.filter((s) => s.anomaly).length,
    intel: makeIntel(),
    pulse: null,
    banner: null,
    onCargoFull: null,
    objective: 'Survey 24 target worlds — start by scanning Kestrel I [hold E near a planet]',
    time: 0,
  };
}

const state = makeState();
const input = makeInput();
const panels = makePanels();

function addLog(text, hot) {
  state.log.push({ text, hot: !!hot, t: state.sol });
  if (state.log.length > 40) state.log.shift();
  statusEl.textContent = text;
}

function refreshDerived() {
  state.upgrades = upgradeLevels(state.economy);
  state.hullMax = hullMaxFor(state.upgrades);
  state.cargoMax = cargoMaxFor(state.upgrades);
  state.targetsDone = surveyTargetCount(state.sector);
  state.surveyedTotal = surveyedCount(state.sector);
  if (state.ship.hull > state.hullMax) state.ship.hull = state.hullMax;
}

function setObjective() {
  if (state.over) return;
  const t = state.targetsDone;
  if (t === 0) state.objective = 'Survey 24 target worlds — start by scanning Kestrel I [hold E near a planet]';
  else if (t < 24) state.objective = `Survey 24 target worlds — ${t}/24 done · next: ${nextTargetName()}`;
  else state.objective = 'Grand Survey complete!';
}

function nextTargetName() {
  const t = findNextTarget(state.sector);
  return t ? t.planet.name : '—';
}

// ---- warp ----
// Warp maths lives in route.js (one formula for the map preview and the
// charge itself). tryWarp only moves one linked hop at a time.

function tryWarp(targetIndex) {
  if (targetIndex === state.systemIndex) return;
  if (!linkedSystems(state.sector, state.systemIndex).has(targetIndex)) {
    showToast(panels, 'No warp lane to that system — warp only to linked neighbours.');
    return;
  }
  const cost = warpCostTo(state, targetIndex);
  if (state.ship.fuel < cost) {
    showToast(panels, `Warp needs ${cost} fuel — you have ${Math.round(state.ship.fuel)}.`);
    return;
  }
  const usedSlingshot = consumeSlingshot(state, targetIndex);
  state.ship.fuel -= cost;
  state.systemIndex = targetIndex;
  state.system = systemByIndex(state.sector, targetIndex);
  state.ship.x = state.system.cx + 420;
  state.ship.y = state.system.cy + 260;
  state.ship.vx = 0; state.ship.vy = 0;
  state.drones = [];
  state.pickups = [];
  cancelSurvey(state);
  state.mapOpen = false;
  state.mapHover = null;
  state.mapHoverRoute = null;
  hideAllPanels(panels);
  sfx.warp();
  setClimateAmbience(state.system.climate ? state.system.climate.key : 'calm');
  addLog(`Warped to ${state.system.name} — ${cost} fuel${usedSlingshot ? ' (slingshot lane, half price)' : ''}`, true);
  setObjective();
}

// ---- survey ----

// One log line for a mission hook result, shared by survey / anomaly /
// delivery completions: a completion pays, an expiry pays nothing and says so.
function logMissionResult(finished) {
  if (!finished) return;
  if (finished.expired) {
    addLog(`Contract EXPIRED: ${finished.name} — deadline passed, no reward`, true);
    showToast(panels, `Contract expired: ${finished.name} — no reward.`);
    sfx.expire();
  } else {
    addLog(`Contract complete: ${finished.name} +${finished.reward} CR${finished.bonus ? ` (+${finished.bonus} early bonus)` : ''}`, true);
  }
}

function updateScanning(dt) {
  const inRange = nearestPlanetInRange(state.ship, state.system, state.upgrades);
  const anomaly = nearestAnomalyInRange(state.ship, state.system, state.upgrades);
  state.scanTarget = inRange ? inRange.planet : null;
  if (input.scanHeld && !state.over && !state.mapOpen && !state.docked) {
    if (inRange && !inRange.planet.surveyed) {
      if (!state.survey || state.survey.target !== inRange.planet) {
        startSurvey(state, inRange.planet);
        sfx.scanTick();
      }
      const done = updateSurvey(state, dt);
      if (done) {
        // Deep Reach survey pays +50%: a far trip is a priced decision.
        const reward = surveyRewardFor(state.system);
        const deepTag = state.system.deep ? ' (Deep Reach ×1.5)' : '';
        state.economy.credits += reward;
        state.economy.score += reward + SCAN.discoveryScore;
        state.creditsEarned += reward;
        const entry = recordDiscovery(state.codex, done, reward, state.sol);
        const finished = noteSurvey(state.economy, done, state.sol);
        logMissionResult(finished);
        addLog(`Surveyed ${done.name} (${done.label}) +${reward} CR${deepTag}${done.weather ? ` — ${done.weather}` : ''} — ${entry.note}`, true);
        // A discovery changes the next move: the sweep names the next
        // target (world + system) and the intel roll returns a concrete
        // route-changing fact (rich deposit or slingshot lane).
        const next = findNextTarget(state.sector);
        const intel = rollSurveyIntel(state, next);
        state.pulse = { x: done.x, y: done.y, maxR: done.radius + 90, until: state.time + 0.9 };
        state.banner = {
          title: `✦ DISCOVERY: ${done.name} — ${done.label}`,
          sub: next
            ? `+${reward} CR · Sweep intel: next target ${next.planet.name} (${next.planet.label}) in ${next.system.name}`
            : `+${reward} CR · All targets surveyed`,
          until: state.time + 3,
        };
        if (intel) addLog(`Survey intel: ${intel}`, true);
        if (next) addLog(`Sweep intel: next target ${next.planet.name} (${next.planet.label}) in ${next.system.name}`, false);
        sfx.discovered();
        showToast(panels, `DISCOVERY: ${done.name} — ${done.label} · +${reward} CR`, 3200);
        refreshDerived();
        setObjective();
        checkWin();
      }
    } else if (anomaly && !state.survey) {
      // Chart the anomaly over 2 seconds of holding E.
      state.survey = { target: anomaly.anomaly, progress: (state.survey?.progress || 0) + dt / 2 };
      if (state.survey.progress >= 1) {
        anomaly.anomaly.charted = true;
        state.survey = null;
        state.economy.credits += SCAN.anomalyReward;
        state.economy.score += SCAN.anomalyReward + SCAN.discoveryScore;
        state.creditsEarned += SCAN.anomalyReward;
        recordAnomaly(state.codex, anomaly.anomaly, state.system.name, state.sol);
        const finishedAnomaly = noteAnomaly(state.economy, state.sol);
        logMissionResult(finishedAnomaly);
        addLog(`Charted ${state.system.name} anomaly +${SCAN.anomalyReward} CR`, true);
        state.banner = {
          title: `✦ ANOMALY CHARTED: ${state.system.name}`,
          sub: `+${SCAN.anomalyReward} CR · The fold hums with trapped starlight`,
          until: state.time + 3,
        };
        sfx.discovered();
        refreshDerived();
      }
    }
  } else if (state.survey && state.survey.target && state.survey.target.kind !== undefined) {
    // Released E mid-survey: keep progress on planets, drop anomaly charts.
    if (state.survey.target.id && state.survey.target.id.startsWith('an')) state.survey = null;
  }
}

function checkWin() {
  if (state.targetsDone >= state.targetsTotal && !state.over) {
    state.over = true;
    state.won = true;
    state.objective = '★ Grand Survey complete — the Vela Reach is mapped!';
    state.economy.score += GAME.winScoreBonus;
    const stats = {
      score: state.economy.score,
      surveyed: state.surveyedTotal,
      codex: state.codex.entries.length,
      codexTotal: state.codexTotal,
      creditsEarned: state.creditsEarned,
      sol: state.sol,
      missions: state.economy.missions.filter((m) => m.done).length,
      upgrades: state.economy.upgradesOwned.size,
      rank: rankFor(state.economy.score),
    };
    openResults(panels, stats);
    addLog('★ GRAND SURVEY COMPLETE ★', true);
  }
}

// ---- per-tick update ----

function update(dt) {
  state.time += dt;
  state.sol += dt / 45;
  // Time pressure ticks even while planning: deadlines and slingshot lanes
  // expire on the Sol clock, so an expired contract or lane is announced
  // the moment it lapses, wherever the player is looking.
  for (const name of expireMissions(state.economy, state.sol)) {
    addLog(`Contract EXPIRED: ${name} — deadline passed, no reward`, true);
    showToast(panels, `Contract expired: ${name} — no reward.`);
    sfx.expire();
  }
  const deadLane = expireIntel(state);
  if (deadLane) {
    addLog(`Slingshot lane to ${deadLane} collapsed — 6 Sol window closed`, true);
    sfx.expire();
  }
  // Edge-triggered keys must be cleared on this path too (see input.js):
  // a key pressed while the map or a panel is open must not fire stale.
  if (state.over || state.mapOpen || state.docked) {
    clearPressed(input);
    return;
  }
  // Planets orbit slowly.
  for (const p of state.system.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = state.system.cx + Math.cos(p.angle) * p.orbit;
    p.y = state.system.cy + Math.sin(p.angle) * p.orbit;
  }
  for (const rock of state.system.belt) {
    rock.angle += rock.spin * dt * 0.1;
  }
  updateShip(state.ship, input, state.upgrades, dt, !!state.survey);
  if (input.fireQueued) {
    input.fireQueued = false;
    if (input.fireMouse) {
      const w = screenToWorld(state.camera, input.mouseX, input.mouseY);
      if (fireShotAt(state.ship, w.x, w.y)) sfx.shoot();
    } else if (fireShot(state.ship)) {
      sfx.shoot();
    }
  }
  updateScanning(dt);
  updateDrones(state, dt, addLog, sfx);
  collideWorld(state, dt, addLog);
  updateFlare(state, dt, addLog, sfx);
  // Pirate spawner.
  state.pirateTimer -= dt;
  if (state.pirateTimer <= 0) {
    state.pirateTimer = HAZARDS.pirateInterval[0] + Math.random() * (HAZARDS.pirateInterval[1] - HAZARDS.pirateInterval[0]);
    if (state.drones.length < 2) spawnDrone(state, addLog, sfx);
  }
  // Hull destroyed: emergency repair at a cost, respawn at the station.
  if (state.ship.hull <= 0) {
    const st = state.system.station || state.sector.systems[0].station;
    state.ship.hull = Math.round(state.hullMax * 0.5);
    state.economy.credits = Math.max(0, state.economy.credits - 150);
    if (st) { state.ship.x = st.x + 90; state.ship.y = st.y + 40; }
    state.ship.vx = 0; state.ship.vy = 0;
    state.ship.fuel = Math.max(state.ship.fuel, 40);
    addLog('Hull breached — emergency repair −150 CR', true);
    sfx.alarm();
  }
  // Stranded: rescue with R.
  if (state.ship.stranded && input.pressed.has('KeyR')) {
    const st = state.system.station || state.sector.systems[0].station;
    if (st) {
      rescueShip(state.ship, st, state.upgrades, state.economy);
      addLog(`Rescue tug towed you to ${st.name} −${FUEL.distressCost} CR`, true);
    }
  }
  // Docking.
  const st = state.system.station;
  if (st && Math.hypot(state.ship.x - st.x, state.ship.y - st.y) < 150) {
    state.nearStation = st;
    if (input.pressed.has('KeyF') && !state.docked) {
      state.docked = true;
      state.ship.vx = 0; state.ship.vy = 0;
      sfx.dock();
      openStation(panels, state, stationCallbacks);
    }
  } else {
    state.nearStation = null;
  }
  clearPressed(input);
}

// ---- station panel callbacks ----

const stationCallbacks = {
  onBuy(def) {
    refreshDerived();
    addLog(`Installed ${def.name} −${def.cost} CR`, true);
    sfx.buy();
    showToast(panels, `${def.name} installed.`);
  },
  onAccept(missionId) {
    const m = state.economy.missions.find((x) => x.id === missionId);
    addLog(`Contract accepted: ${m.name} — due Sol ${m.deadline.toFixed(1)} (${m.window} Sol window)`);
    showToast(panels, `Contract accepted: ${m.name} — due Sol ${m.deadline.toFixed(1)}`);
  },
  onStationAction(action) {
    if (action === 'sell') {
      const gained = sellOre(state.economy, state.system.station);
      if (gained > 0) {
        state.creditsEarned += gained;
        state.economy.score += Math.round(gained / 2);
        addLog(`Sold ore +${gained} CR at ${state.system.station.name}`, true);
        const finishedDelivery = noteDelivery(state.economy, state.system.station, state.sol);
        logMissionResult(finishedDelivery);
        sfx.buy();
        openStation(panels, state, stationCallbacks);
      }
    } else if (action === 'fuel10') {
      const bought = buyFuel(state.economy, state.ship, 10);
      if (bought > 0) { addLog(`Bought ${bought} fuel`); openStation(panels, state, stationCallbacks); }
      else showToast(panels, 'Not enough credits or tank full.');
    } else if (action === 'fuelfull') {
      const need = Math.ceil(FUEL.max - state.ship.fuel);
      const bought = buyFuel(state.economy, state.ship, need);
      if (bought > 0) { addLog(`Tank filled +${bought} fuel`); openStation(panels, state, stationCallbacks); }
      else showToast(panels, 'Not enough credits or tank full.');
    } else if (action === 'undock') {
      state.docked = false;
      hideAllPanels(panels);
      addLog(`Undocked from ${state.system.station.name}`);
    }
  },
};

// ---- keys that open panels ----

function onKey(code) {
  unlockAudio();
  if (code === 'KeyM') {
    state.mapOpen = !state.mapOpen;
    if (!state.mapOpen) hideAllPanels(panels);
    else hideAllPanels(panels);
    return;
  }
  if (code === 'Escape') {
    state.mapOpen = false;
    state.docked = false;
    hideAllPanels(panels);
    return;
  }
  if (code === 'KeyC') {
    if (panels.codex.classList.contains('open')) panels.codex.classList.remove('open');
    else { hideAllPanels(panels); openCodex(panels, state.codex, state.codexTotal); }
    return;
  }
  if (code === 'KeyH') {
    if (panels.help.classList.contains('open')) panels.help.classList.remove('open');
    else { hideAllPanels(panels); openHelp(panels); }
    return;
  }
  if (code === 'KeyR' && state.over) location.reload();
}

// ---- render ----

function render() {
  // Camera follows the ship, clamped to the system.
  const cam = state.camera;
  cam.x = Math.max(0, Math.min(3400 - VIEW.width, state.ship.x - VIEW.width / 2));
  cam.y = Math.max(0, Math.min(3400 - VIEW.height, state.ship.y - VIEW.height / 2));
  drawBackground(ctx, cam, state.time * 1000, state.system);
  drawStar(ctx, state.system, cam);
  drawBelt(ctx, state.system.belt, cam, state.intel && state.intel.depositSystem === state.systemIndex);
  for (const p of state.system.planets) {
    drawPlanet(ctx, p, cam, state.time * 1000, state.scanTarget === p);
  }
  if (state.system.station) drawStation(ctx, state.system.station, cam, state.time * 1000);
  if (state.system.anomaly) drawAnomaly(ctx, state.system.anomaly, cam, state.time * 1000);
  drawOrePickups(ctx, state.pickups, cam, state.time * 1000, state.intel && state.intel.depositSystem === state.systemIndex);
  drawDrones(ctx, state.drones, cam);
  drawShip(ctx, state.ship, cam, state.time * 1000);
  drawScanRing(ctx, state.ship, state.survey, state.scanTarget, cam, state.time * 1000, SCAN.range[state.upgrades.scanner]);
  drawPulse(ctx, state, cam);
  drawWeather(ctx, state.system, state.time * 1000);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.mapOpen) drawSectorMap(ctx, state);
}

// ---- sector map clicks ----

canvas.addEventListener('click', (e) => {
  if (!state.mapOpen) return;
  const { x: mx, y: my } = logicalPoint(canvas, e);
  for (const s of state.sector.systems) {
    if (Math.hypot(mx - s.mapX, my - s.mapY) < 26) {
      tryWarp(s.index);
      return;
    }
  }
});

canvas.addEventListener('mousemove', (e) => {
  if (!state.mapOpen) return;
  const { x: mx, y: my } = logicalPoint(canvas, e);
  state.mapHover = null;
  state.mapHoverRoute = null;
  for (const s of state.sector.systems) {
    if (Math.hypot(mx - s.mapX, my - s.mapY) < 26) {
      // Hovering ANY system previews the full route there (fuel, time,
      // waiting reward); the single-hop warp cost only applies to linked
      // neighbours, which is what a click will actually charge.
      state.mapHover = s.index;
      state.mapHoverRoute = estimateRoute(state, s.index);
      if (linkedSystems(state.sector, state.systemIndex).has(s.index)) {
        state.mapHoverCost = warpCostTo(state, s.index);
      }
      return;
    }
  }
});

// ---- boot ----

function boot() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  attachInput(input, canvas, onKey);
  canvas.addEventListener('pointerdown', unlockAudio, { once: true });
  state.onCargoFull = () => showToast(panels, 'Cargo full — sell ore at a station.');
  setClimateAmbience(state.system.climate ? state.system.climate.key : 'calm');
  addLog('SSV Wayfinder launched — Grand Survey of the Vela Reach begins.', true);
  addLog('Objective: survey 24 target worlds. Hold E near a planet to scan.');
  refreshDerived();
  setObjective();

  if (SHOT) {
    // Deterministic screenshot mode: script the scene, run fixed ticks,
    // render once, stop. No animation loop, so the capture is stable.
    const api = {};
    applyShot(state, SHOT, api);
    refreshDerived();
    for (let i = 0; i < 90; i++) update(1 / 60);
    // Re-light the engine visuals the ticks decayed (flame + trail).
    if (SHOT === 'play') {
      state.ship.thrusting = true;
      for (let i = 0; i < 14; i++) {
        state.ship.trail.push({ x: state.ship.x - i * 9 - Math.random() * 4, y: state.ship.y + i * 4, life: 0.5 - i * 0.03 });
      }
    }
    if (api.openStationSoon) openStation(panels, state, stationCallbacks);
    if (api.openCodexSoon) openCodex(panels, state.codex, state.codexTotal);
    if (api.openResultsSoon) {
      openResults(panels, {
        score: state.economy.score,
        surveyed: state.surveyedTotal,
        codex: state.codex.entries.length,
        codexTotal: state.codexTotal,
        creditsEarned: state.creditsEarned,
        sol: state.sol,
        missions: state.economy.missions.filter((m) => m.done).length,
        upgrades: state.economy.upgradesOwned.size,
        rank: rankFor(state.economy.score),
      });
    }
    render();
    // Headless screenshot runs can fire a resize after load, which clears
    // the canvas bitmap (setting canvas.width resets it). Re-render on
    // resize and once more on the next frame so the capture is stable.
    const redraw = () => { fitCanvas(); render(); };
    window.addEventListener('resize', redraw);
    requestAnimationFrame(redraw);
    document.title = `STELLAR DRIFT — shot ${SHOT}`;
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
