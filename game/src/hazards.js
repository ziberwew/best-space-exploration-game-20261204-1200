// hazards.js — the environment fighting back: solar flares, planetary and
// asteroid collisions, and free fuel scooping at gas giants.

import { FUEL, HAZARDS } from './config.js';
import { shipSpeed } from './ship.js';

export function updateFlare(state, dt, addLog, sfx) {
  const f = state.flare;
  // Storm climates feed flares: the quiet gap between warnings shrinks in
  // ion-storm and void-gale systems (flareMult 1.5–1.8), so the far systems
  // are dangerous in a second way, not just slower to scan.
  const climate = state.system && state.system.climate;
  const flareMult = climate ? climate.flareMult : 1;
  if (f.active > 0) {
    f.active -= dt;
    const nearStation = state.system.station &&
      Math.hypot(state.ship.x - state.system.station.x, state.ship.y - state.system.station.y) < 320;
    state.ship.hull -= HAZARDS.flareDps * (nearStation ? 0.4 : 1) * dt;
    if (f.active <= 0) addLog('Solar flare passed.');
  } else if (f.warn > 0) {
    f.warn -= dt;
    if (f.warn <= 0) {
      f.active = 10;
      addLog('⚠ SOLAR FLARE — hull taking damage!', true);
      sfx.alarm();
    }
  } else {
    f.timer -= dt;
    if (f.timer <= 0) {
      f.warn = HAZARDS.flareWarnSeconds;
      f.timer = (70 + Math.random() * 40) / flareMult;
      addLog(`⚠ Solar flare incoming — seek a station!${flareMult > 1 ? ` (${climate.name} feeds the flare)` : ''}`, true);
    }
  }
}

export function collideWorld(state, dt, addLog) {
  const ship = state.ship;
  // Planets: soft bounce + scrape damage if fast.
  for (const p of state.system.planets) {
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    const min = p.radius + 16;
    if (d < min && d > 0.01) {
      const nx = (ship.x - p.x) / d;
      const ny = (ship.y - p.y) / d;
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        if (into < -140) {
          ship.hull -= 6;
          addLog('Hull scrape on planetary approach −6');
        }
        ship.vx -= into * nx * 1.4;
        ship.vy -= into * ny * 1.4;
      }
    }
  }
  // Asteroids: bump + damage.
  for (const rock of state.system.belt) {
    const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (d < rock.radius + 14 && d > 0.01) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * (rock.radius + 14);
      ship.y = rock.y + ny * (rock.radius + 14);
      ship.vx = nx * 60 + ship.vx * 0.3;
      ship.vy = ny * 60 + ship.vy * 0.3;
      ship.hull -= 4;
    }
  }
  // Gas-giant scooping: slow flight near a gas giant refills fuel free.
  for (const p of state.system.planets) {
    if (!p.scoopable) continue;
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (d < p.radius + 90 && shipSpeed(ship) < 90 && ship.fuel < FUEL.max) {
      ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.scoopPerSec * dt);
      if (Math.random() < dt * 0.5) addLog('Scooping hydrogen from gas giant…');
    }
  }
}
