// ship.js — the survey ship: Newtonian thrust + drift, fuel, hull, cargo.
// Thrust accelerates; nothing brakes for you except a light drag and the
// brake key. Running out of fuel strands the ship until a rescue (costly).

import { FUEL, SHIP } from './config.js';

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: FUEL.start,
    hull: SHIP.hullMax[0],
    thrusting: false,
    braking: false,
    stranded: false,
    trail: [],          // engine trail points for the render
    shots: [],          // projectiles fired by the ship
    fireCooldown: 0,
  };
}

export function engineTier(upgrades) { return upgrades.engine; }
export function hullMaxFor(upgrades) { return SHIP.hullMax[upgrades.cargo]; }
export function cargoMaxFor(upgrades) { return SHIP.cargoMax[upgrades.cargo]; }

export function updateShip(ship, input, upgrades, dt, holding) {
  const tier = upgrades.engine;
  const accel = SHIP.accel[tier];
  const burn = FUEL.thrustPerSec * FUEL.thrustEfficiency[tier];
  ship.thrusting = false;
  ship.braking = false;
  if (ship.fireCooldown > 0) ship.fireCooldown -= dt;

  if (ship.fuel > 0 && !ship.stranded) {
    if (input.left) ship.angle -= SHIP.turnRate * dt;
    if (input.right) ship.angle += SHIP.turnRate * dt;
    if (input.thrust) {
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;
      ship.fuel = Math.max(0, ship.fuel - burn * dt);
      ship.thrusting = true;
    }
    if (input.brake) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 1) {
        const k = Math.max(0, 1 - (SHIP.brake * dt) / sp);
        ship.vx *= k; ship.vy *= k;
      }
      ship.fuel = Math.max(0, ship.fuel - burn * 0.4 * dt);
      ship.braking = true;
    }
  }
  // Light drag keeps drift controllable without killing the feel.
  // While a survey is running (holding=true), the survey stabilisers bite
  // much harder: the ship holds station by the planet instead of drifting
  // out of scanner range mid-scan — which matters most in storm climates,
  // where a scan takes 25–35% longer and every second of drift counts.
  const dragK = Math.exp(-SHIP.drag * (holding ? 7 : 1) * dt);
  ship.vx *= dragK; ship.vy *= dragK;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft wall: the system edge pushes the ship back in.
  const M = 3400, R = 60;
  if (ship.x < R) { ship.x = R; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > M - R) { ship.x = M - R; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < R) { ship.y = R; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > M - R) { ship.y = M - R; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4) ship.stranded = true;

  // Engine trail: keep the last ~26 exhaust points.
  if (ship.thrusting) {
    const tx = ship.x - Math.cos(ship.angle) * 18;
    const ty = ship.y - Math.sin(ship.angle) * 18;
    ship.trail.push({ x: tx, y: ty, life: 0.5 });
  }
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);

  // Projectiles fly straight and die after 1.1s.
  for (const s of ship.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  ship.shots = ship.shots.filter((s) => s.life > 0);
}

export function fireShot(ship) {
  if (ship.fireCooldown > 0 || ship.stranded) return false;
  const speed = 620;
  ship.shots.push({
    x: ship.x + Math.cos(ship.angle) * 22,
    y: ship.y + Math.sin(ship.angle) * 22,
    vx: Math.cos(ship.angle) * speed + ship.vx * 0.5,
    vy: Math.sin(ship.angle) * speed + ship.vy * 0.5,
    life: 1.1,
  });
  ship.fireCooldown = 0.22;
  return true;
}

// Fire toward a world point (mouse aim) without turning the ship.
export function fireShotAt(ship, tx, ty) {
  if (ship.fireCooldown > 0 || ship.stranded) return false;
  const a = Math.atan2(ty - ship.y, tx - ship.x);
  const speed = 620;
  ship.shots.push({
    x: ship.x + Math.cos(a) * 22,
    y: ship.y + Math.sin(a) * 22,
    vx: Math.cos(a) * speed + ship.vx * 0.5,
    vy: Math.sin(a) * speed + ship.vy * 0.5,
    life: 1.1,
  });
  ship.fireCooldown = 0.22;
  return true;
}

// Rescue: a tug tows the stranded ship to the nearest station. It is
// deliberately expensive — 120 CR, half the ore aboard is jettisoned to pay
// the tug, and only 30 fuel comes back — so running dry is never a cheap
// refuel strategy (it costs more per unit than buying fuel at 2 CR/unit).
export function rescueShip(ship, station, upgrades, economy) {
  ship.x = station.x + 90;
  ship.y = station.y + 40;
  ship.vx = 0; ship.vy = 0;
  ship.fuel = 30;
  ship.stranded = false;
  if (economy) {
    economy.credits = Math.max(0, economy.credits - FUEL.distressCost);
    economy.ore = Math.floor(economy.ore / 2);
  }
  ship.hull = Math.min(hullMaxFor(upgrades), ship.hull + 20);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
