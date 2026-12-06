// combat.js — pirate drones: spawning, pursuit, shooting, and what happens
// when the ship's laser hits them or an asteroid. Ore drops are pickups the
// ship collects by flying over them.

import { TRADE, HAZARDS } from './config.js';
import { noteKill } from './economy.js';
import { oreGainWithIntel } from './discovery.js';

export function spawnDrone(state, addLog, sfx) {
  const a = Math.random() * Math.PI * 2;
  const d = 500 + Math.random() * 200;
  state.drones.push({
    x: state.ship.x + Math.cos(a) * d,
    y: state.ship.y + Math.sin(a) * d,
    vx: 0, vy: 0, angle: 0,
    hp: HAZARDS.droneHull, maxHp: HAZARDS.droneHull,
    shots: [], fireTimer: 1.4,
  });
  addLog('⚠ Pirate drone on scope!', true);
  sfx.alarm();
}

function dropOre(state, x, y, count) {
  for (let i = 0; i < count; i++) {
    state.pickups.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      seed: Math.random() * 6,
    });
  }
}

export function updateDrones(state, dt, addLog, sfx) {
  // Ion interference: in storm climates the drones' shots scatter and fly
  // slower (80% speed), so the same fight is a little fairer where the
  // weather is worst — the climate cuts both ways.
  const climate = state.system && state.system.climate;
  const scatter = climate && climate.scanFactor > 1 ? 0.8 : 1;
  for (const d of state.drones) {
    const dx = state.ship.x - d.x;
    const dy = state.ship.y - d.y;
    const dist = Math.hypot(dx, dy) || 1;
    d.angle = Math.atan2(dy, dx);
    const speed = 130;
    d.vx += (dx / dist) * speed * dt * 2;
    d.vy += (dy / dist) * speed * dt * 2;
    d.vx *= Math.exp(-0.8 * dt);
    d.vy *= Math.exp(-0.8 * dt);
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.fireTimer -= dt;
    if (dist < 420 && d.fireTimer <= 0) {
      d.fireTimer = 1.6;
      d.shots.push({ x: d.x, y: d.y, vx: (dx / dist) * 260 * scatter, vy: (dy / dist) * 260 * scatter, life: 2.2 });
    }
    for (const s of d.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
    d.shots = d.shots.filter((s) => s.life > 0);
    // Drone shots hit the ship.
    for (const s of d.shots) {
      if (Math.hypot(s.x - state.ship.x, s.y - state.ship.y) < 18) {
        s.life = 0;
        state.ship.hull -= HAZARDS.droneShotDps * 0.5;
        sfx.hit();
      }
    }
    d.shots = d.shots.filter((s) => s.life > 0);
  }
  // Ship shots vs drones and asteroids.
  for (const s of state.ship.shots) {
    for (const d of state.drones) {
      if (d.hp > 0 && Math.hypot(s.x - d.x, s.y - d.y) < 18) {
        d.hp -= 15;
        s.life = 0;
        if (d.hp <= 0) {
          state.economy.score += 40;
          const finished = noteKill(state.economy, state.sol);
          if (finished && finished.expired) addLog(`Contract EXPIRED: ${finished.name} — deadline passed, no reward`, true);
          else if (finished) addLog(`Contract complete: ${finished.name} +${finished.reward} CR${finished.bonus ? ` (+${finished.bonus} early bonus)` : ''}`, true);
          addLog('Pirate drone destroyed +40 score', true);
          dropOre(state, d.x, d.y, TRADE.droneOreDrop);
          sfx.hit();
        }
      }
    }
    for (const rock of state.system.belt) {
      if (rock.hp > 0 && Math.hypot(s.x - rock.x, s.y - rock.y) < rock.radius + 6) {
        rock.hp = 0;
        s.life = 0;
        dropOre(state, rock.x, rock.y, TRADE.orePerRock);
        addLog(`Mined belt rock — ${TRADE.orePerRock} ore loose`);
        sfx.pickup();
      }
    }
  }
  state.drones = state.drones.filter((d) => d.hp > 0);
  state.system.belt = state.system.belt.filter((r) => r.hp > 0);
  // Pickups drift and get collected.
  for (const p of state.pickups) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-0.5 * dt); p.vy *= Math.exp(-0.5 * dt);
    if (Math.hypot(p.x - state.ship.x, p.y - state.ship.y) < 28) {
      p.taken = true;
      // Ore pays double while a rich-deposit intel points at this system.
      const gain = oreGainWithIntel(state);
      const room = state.cargoMax - state.economy.ore;
      if (room > 0) {
        state.economy.ore += Math.min(gain, room);
        if (gain > 1) addLog(`Rich deposit ore +${Math.min(gain, room)}`, true);
      } else {
        // Toast needs the panels; the main loop passes a notifier instead.
        if (state.onCargoFull) state.onCargoFull();
      }
    }
  }
  state.pickups = state.pickups.filter((p) => !p.taken);
}
