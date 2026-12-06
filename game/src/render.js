// render.js — all canvas drawing: parallax starfield, nebula, star, planets
// with procedural detail (bands, craters, rings), asteroid belt, station,
// ship with engine trail, pirates, scan ring, and the full HUD (fuel, hull,
// credits, cargo, survey progress, objective, discovery log, minimap).
// One consistent palette: deep navy space, cyan + amber UI, coral hazards.

import { VIEW } from './config.js';
import { makeRng } from './random.js';
import { intelSummary } from './discovery.js';
import { nearestDeadline } from './economy.js';
import { routeSummary, linkedSystems } from './route.js';

export const PALETTE = {
  bg: '#070b16',
  panel: 'rgba(10, 18, 34, 0.82)',
  panelEdge: '#2a4a6b',
  cyan: '#6ee7ff',
  amber: '#ffb454',
  coral: '#ff6b6b',
  green: '#7dff9e',
  text: '#dfe9f5',
  dim: '#8fa8c4',
};

function starLayers(seed) {
  const rng = makeRng(seed);
  const layers = [];
  for (let l = 0; l < 3; l++) {
    const stars = [];
    for (let i = 0; i < 140 - l * 30; i++) {
      stars.push({
        x: rng.range(0, VIEW.width), y: rng.range(0, VIEW.height),
        r: rng.range(0.5, 1.6 - l * 0.3), a: rng.range(0.35, 1),
      });
    }
    layers.push({ depth: 0.15 + l * 0.25, stars });
  }
  return layers;
}

const LAYERS = starLayers(99);

export function drawBackground(ctx, camera, time, system) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Climate sky wash: each system tints the whole sky its own colour, so
  // the Deep Reach looks different the moment you arrive — storm violet,
  // ember orange, gale indigo — before you read a single label.
  const climate = system && system.climate;
  if (climate) {
    ctx.fillStyle = climate.sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Nebula blobs, fixed in world space so they parallax slowly.
  const nebulae = [
    { x: 400, y: 300, r: 420, c: 'rgba(64, 80, 180, 0.20)' },
    { x: 2600, y: 2400, r: 520, c: 'rgba(150, 60, 140, 0.16)' },
    { x: 900, y: 2900, r: 460, c: 'rgba(30, 120, 140, 0.16)' },
    { x: 3000, y: 600, r: 380, c: 'rgba(180, 90, 40, 0.12)' },
  ];
  for (const n of nebulae) {
    const sx = n.x - camera.x * 0.4;
    const sy = n.y - camera.y * 0.4;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
  }
  // Parallax stars.
  for (const layer of LAYERS) {
    for (const s of layer.stars) {
      const sx = (((s.x - camera.x * layer.depth) % VIEW.width) + VIEW.width) % VIEW.width;
      const sy = (((s.y - camera.y * layer.depth) % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(time * 0.001 + s.x));
      ctx.fillStyle = '#cfe6ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawStar(ctx, system, camera) {
  const sx = system.cx - camera.x;
  const sy = system.cy - camera.y;
  const r = system.starRadius;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
  g.addColorStop(0, system.starColor);
  g.addColorStop(0.25, system.starColor + '55');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.starColor;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(sx - r * 0.25, sy - r * 0.25, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function planetDetail(ctx, planet, sx, sy) {
  const rng = makeRng(planet.detailSeed);
  const r = planet.radius;
  if (planet.kind === 'gas' || planet.kind === 'ringed' || planet.kind === 'storm') {
    // Horizontal bands.
    for (let i = 0; i < 6; i++) {
      const y = sy - r + ((i + 0.5) / 6) * r * 2;
      const w = Math.sqrt(Math.max(0, r * r - (y - sy) * (y - sy)));
      ctx.fillStyle = planet.colors[i % planet.colors.length];
      ctx.globalAlpha = 0.35 + rng.next() * 0.3;
      ctx.fillRect(sx - w, y - 3, w * 2, 6 + rng.next() * 4);
    }
    ctx.globalAlpha = 1;
  } else {
    // Craters / patches.
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, r * 0.6);
      const cx = sx + Math.cos(a) * d;
      const cy = sy + Math.sin(a) * d;
      const cr = rng.range(r * 0.08, r * 0.22);
      ctx.fillStyle = planet.colors[(i + 1) % planet.colors.length];
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawPlanet(ctx, planet, camera, time, highlight) {
  const sx = planet.x - camera.x;
  const sy = planet.y - camera.y;
  if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) return;
  const r = planet.radius;
  // Atmosphere glow.
  const g = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 1.5);
  g.addColorStop(0, planet.colors[1] + '44');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  body.addColorStop(0, planet.colors[2]);
  body.addColorStop(0.55, planet.colors[1]);
  body.addColorStop(1, planet.colors[0]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Clip detail to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  planetDetail(ctx, planet, sx, sy);
  // Night side.
  ctx.fillStyle = 'rgba(4, 8, 18, 0.35)';
  ctx.fillRect(sx, sy - r, r, r * 2);
  ctx.restore();
  // Rings.
  if (planet.ringed) {
    ctx.strokeStyle = 'rgba(240, 214, 160, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.9, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 214, 160, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 2.15, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Surveyed marker.
  if (planet.surveyed) {
    ctx.fillStyle = PALETTE.green;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ SURVEYED', sx, sy - r - 26);
  }
  // Name label.
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, sx, sy + r + 20);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(planet.label, sx, sy + r + 35);
  // Highlight ring when it is the scan target.
  if (highlight) {
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // The scan target names its weather, so the player reads the local sky
    // (and the scan slowdown it implies) before committing to the survey.
    if (planet.weather) {
      ctx.fillStyle = '#c3ccff';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(planet.weather, sx, sy + r + 50);
    }
  }
}

export function drawBelt(ctx, belt, camera, rich) {
  ctx.fillStyle = '#9aa4b5';
  for (const rock of belt) {
    const sx = rock.x - camera.x;
    const sy = rock.y - camera.y;
    if (sx < -30 || sx > VIEW.width + 30 || sy < -30 || sy > VIEW.height + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.angle);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.5);
    ctx.lineTo(0, -rock.radius);
    ctx.lineTo(rock.radius, -rock.radius * 0.4);
    ctx.lineTo(rock.radius * 0.7, rock.radius * 0.7);
    ctx.lineTo(-rock.radius * 0.6, rock.radius * 0.8);
    ctx.closePath();
    ctx.fill();
    // Rich deposit: the belt rocks carry a gold mineral rim, so the
    // deposit is visible in the world, not only in the HUD text.
    if (rich) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawStation(ctx, station, camera, time) {
  const sx = station.x - camera.x;
  const sy = station.y - camera.y;
  if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.0004) * 0.08);
  // Docking arms.
  ctx.strokeStyle = '#5a7ba6';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-70, 0); ctx.lineTo(70, 0);
  ctx.moveTo(0, -46); ctx.lineTo(0, 46);
  ctx.stroke();
  // Hub.
  ctx.fillStyle = '#c8d6e8';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a4a6b';
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  // Blinking beacon.
  ctx.fillStyle = Math.sin(time * 0.006) > 0 ? '#ff6b6b' : '#7a2a2a';
  ctx.beginPath();
  ctx.arc(0, -52, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(station.name, sx, sy + 74);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('STATION — press F to dock', sx, sy + 89);
}

export function drawAnomaly(ctx, anomaly, camera, time) {
  const sx = anomaly.x - camera.x;
  const sy = anomaly.y - camera.y;
  if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
  const pulse = 1 + 0.18 * Math.sin(time * 0.003 + anomaly.pulse);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, anomaly.radius * 1.6 * pulse);
  g.addColorStop(0, 'rgba(167, 139, 250, 0.85)');
  g.addColorStop(0.5, 'rgba(122, 95, 208, 0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, anomaly.radius * 1.6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, anomaly.radius * 0.7, time * 0.001, time * 0.001 + Math.PI * 1.4);
  ctx.stroke();
  ctx.fillStyle = '#e0d4ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(anomaly.charted ? '✓ CHARTED ANOMALY' : 'SPATIAL ANOMALY', sx, sy - anomaly.radius - 14);
}

export function drawShip(ctx, ship, camera, time) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  // Engine trail.
  for (const p of ship.trail) {
    const px = p.x - camera.x;
    const py = p.y - camera.y;
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(px, py, 3.5 * p.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Projectiles.
  ctx.fillStyle = '#ffe08a';
  for (const s of ship.shots) {
    ctx.beginPath();
    ctx.arc(s.x - camera.x, s.y - camera.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship silhouette: a swept survey hull you can recognise at a glance.
  // Drawn 1.3x so the ship reads as the frame's protagonist, not a speck.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.scale(1.3, 1.3);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 0.05) * 5;
    const fg = ctx.createLinearGradient(0, 14, 0, 14 + flick);
    fg.addColorStop(0, '#ffe08a');
    fg.addColorStop(1, 'rgba(255, 107, 107, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flick);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a4a6b';
  ctx.beginPath();
  ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(0, -6, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawDrones(ctx, drones, camera) {
  for (const d of drones) {
    const sx = d.x - camera.x;
    const sy = d.y - camera.y;
    if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(d.angle);
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, 10);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Hull bar.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 16, sy - 24, 32, 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(sx - 16, sy - 24, 32 * (d.hp / d.maxHp), 4);
  }
  ctx.fillStyle = '#ffb0b0';
  for (const s of drones.flatMap((d) => d.shots)) {
    ctx.beginPath();
    ctx.arc(s.x - camera.x, s.y - camera.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawOrePickups(ctx, pickups, camera, time, rich) {
  for (const p of pickups) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    const bob = Math.sin(time * 0.004 + p.seed) * 3;
    // Rich deposit: ore chunks pulse with a gold ring — the ×2 value is
    // visible in the world before the player collects it.
    if (rich) {
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.5 + 0.4 * Math.sin(time * 0.005 + p.seed)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy + bob, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    ctx.save();
    ctx.translate(sx, sy + bob);
    ctx.rotate(p.seed);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
}

export function drawScanRing(ctx, ship, survey, scanTarget, camera, time, scanRange) {
  if (!scanTarget) return;
  const sx = scanTarget.x - camera.x;
  const sy = scanTarget.y - camera.y;
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, scanTarget.radius + scanRange * 0.4, 0, Math.PI * 2);
  ctx.stroke();
  if (survey && survey.target === scanTarget) {
    // Survey tether: a dashed line from the ship to the planet while the
    // stabilisers hold station, so the hold is visible, not just felt.
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x - camera.x, ship.y - camera.y);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    const pr = survey.progress;
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, scanTarget.radius + 26, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING… ${Math.round(pr * 100)}%`, sx, sy - scanTarget.radius - 44);
  }
}

// Scan-complete pulse: the moment a survey lands — an expanding ring on
// the planet (progress ring → pulse → ✓ SURVEYED marker → banner), so the
// discovery reads as one finished gesture, not a silent counter tick.
export function drawPulse(ctx, state, camera) {
  const pulse = state.pulse;
  if (!pulse || state.time >= pulse.until) return;
  const t = 1 - (pulse.until - state.time) / 0.9; // 0 → 1 over 0.9 s
  const sx = pulse.x - camera.x;
  const sy = pulse.y - camera.y;
  const r = 24 + t * pulse.maxR;
  ctx.strokeStyle = `rgba(110, 231, 255, ${(1 - t) * 0.85})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 209, 102, ${(1 - t) * 0.5})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.7, 0, Math.PI * 2);
  ctx.stroke();
}

// Weather, drawn over the world but under the HUD: drifting motes of the
// system's climate — dust in the calm and breeze, ion rain in the storms,
// embers in the Reaches, snow in the gale. Positions are seeded per system
// and drift with time, so the weather is stable per system and alive per
// frame; the calm system draws nothing at all.
export function drawWeather(ctx, system, time) {
  const climate = system && system.climate;
  if (!climate || climate.key === 'calm') return; // calm space: no weather
  const rng = makeRng(system.index * 131 + 7);
  const count = climate.key === 'gale' ? 70 : climate.key === 'storm' ? 60 : 36;
  const t = time / 1000;
  for (let i = 0; i < count; i++) {
    const bx = rng.range(0, VIEW.width);
    const by = rng.range(0, VIEW.height);
    const speed = rng.range(12, 42);
    const size = rng.range(1, 3.2);
    let x = bx;
    let y = by;
    let alpha = 0.3;
    if (climate.particle === 'rain') {
      // Ion rain: fast diagonal streaks.
      x = (((bx + t * speed * 0.7) % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      y = (((by + t * speed * 2.4) % (VIEW.height + 40)) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      ctx.strokeStyle = `rgba(167, 139, 250, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 12);
      ctx.stroke();
      continue;
    }
    if (climate.particle === 'ember') {
      y = (((by - t * speed * 0.5) % VIEW.height) + VIEW.height) % VIEW.height;
      x = bx + Math.sin(t + i) * 8;
      alpha = 0.25 + 0.25 * Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = `rgba(255, 140, 66, ${Math.max(0.05, alpha)})`;
    } else if (climate.particle === 'snow') {
      x = (((bx + t * speed * 0.4) % (VIEW.width + 20)) + VIEW.width + 20) % (VIEW.width + 20) - 10;
      y = (((by + t * speed * 0.7) % (VIEW.height + 20)) + VIEW.height + 20) % (VIEW.height + 20) - 10;
      ctx.fillStyle = `rgba(230, 235, 255, ${alpha})`;
    } else {
      // Dust: slow drifting motes.
      x = (((bx + t * speed * 0.3) % (VIEW.width + 20)) + VIEW.width + 20) % (VIEW.width + 20) - 10;
      y = by + Math.sin(t * 0.5 + i) * 6;
      ctx.fillStyle = `rgba(190, 210, 235, ${alpha * 0.7})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 4);
  ctx.textAlign = 'left';
}

export function drawHud(ctx, state) {
  const { ship, economy, upgrades, sector, system, sol, codex } = state;
  const surveyed = state.surveyedTotal;
  const targets = state.targetsDone;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Top-left panel: ship status.
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.fillRect(12, 12, 300, 188);
  ctx.strokeRect(12, 12, 300, 188);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SSV WAYFINDER', 24, 34);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`${system.name} System  ·  Sol ${sol.toFixed(1)}`, 24, 50);
  bar(ctx, 24, 66, 276, 12, ship.fuel / 100, ship.fuel < 25 ? PALETTE.coral : PALETTE.amber, 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, 24, 94, 276, 12, ship.hull / state.hullMax, ship.hull < 35 ? PALETTE.coral : PALETTE.green, 'HULL', `${Math.round(ship.hull)}/${state.hullMax}`);
  bar(ctx, 24, 122, 276, 12, economy.ore / state.cargoMax, '#ffd166', 'ORE CARGO', `${economy.ore}/${state.cargoMax}`);
  // Discovery intel line: the active route-changing intel (rich deposit /
  // slingshot lane) so the player can act on it from the HUD.
  const intel = state.intel ? intelSummary(state) : '';
  if (intel) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('INTEL ' + intel, 24, 148);
  }
  // Climate line: the local sky and what it costs (storms slow scans).
  if (system.climate) {
    ctx.fillStyle = '#c3ccff';
    ctx.font = '11px system-ui, sans-serif';
    const slow = system.climate.scanFactor > 1 ? ` · scan ×${system.climate.scanFactor}` : '';
    ctx.fillText(`☁ ${system.climate.name}${slow}`, 24, 166);
  }
  // Deadline line: the nearest live contract deadline, red under 2 Sol.
  const dl = nearestDeadline(economy, sol);
  if (dl) {
    ctx.fillStyle = dl.solsLeft < 2 ? PALETTE.coral : PALETTE.amber;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`⏱ ${dl.mission.name} — due Sol ${dl.mission.deadline.toFixed(1)} (${dl.solsLeft.toFixed(1)} Sol left)`, 24, 184);
  }
  // Top-right panel: credits + survey progress.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(VIEW.width - 312, 12, 300, 132);
  ctx.strokeRect(VIEW.width - 312, 12, 300, 132);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`◈ ${economy.credits} CR`, VIEW.width - 300, 36);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`GRAND SURVEY  ${targets}/${state.targetsTotal}`, VIEW.width - 300, 58);
  bar(ctx, VIEW.width - 300, 82, 276, 12, targets / state.targetsTotal, PALETTE.cyan, 'TARGETS', `${targets}/${state.targetsTotal}`);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Planets surveyed ${surveyed}/${sector.systems.length * 3}  ·  Codex ${codex.entries.length}/${state.codexTotal}`, VIEW.width - 300, 114);
  ctx.fillText(`Upgrades ${economy.upgradesOwned.size}/9  ·  Score ${economy.score}`, VIEW.width - 300, 132);
  // Objective strip (top centre).
  const obj = state.objective;
  ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
  const ow = ctx.measureText(obj).width + 28;
  ctx.fillRect((VIEW.width - ow) / 2, 12, ow, 28);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect((VIEW.width - ow) / 2, 12, ow, 28);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(obj, VIEW.width / 2, 31);
  ctx.textAlign = 'left';
  // Discovery log (right, below the credits panel).
  drawLog(ctx, state);
  // Controls strip (bottom-left), lifted clear of the HTML brand line
  // that sits at the very bottom of the viewport.
  ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
  ctx.fillRect(12, VIEW.height - 56, 560, 22);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows thrust · E scan · Click fire · F dock · M sector map · C codex · H help', 20, VIEW.height - 41);
  // Flare warning.
  if (state.flare && state.flare.active) {
    ctx.fillStyle = PALETTE.coral;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE — HULL TAKING DAMAGE', VIEW.width / 2, 64);
    ctx.textAlign = 'left';
  } else if (state.flare && state.flare.warn > 0) {
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ SOLAR FLARE IN ${Math.ceil(state.flare.warn)}s — SEEK A STATION`, VIEW.width / 2, 64);
    ctx.textAlign = 'left';
  }
  if (ship.stranded) {
    ctx.fillStyle = PALETTE.coral;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OUT OF FUEL — PRESS R FOR RESCUE (−120 CR)', VIEW.width / 2, VIEW.height / 2 - 40);
    ctx.textAlign = 'left';
  }
}

function drawLog(ctx, state) {
  const x = VIEW.width - 312;
  const y = 156;
  const w = 300;
  const h = 196;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('▸ DISCOVERY LOG', x + 10, y + 18);
  ctx.font = '12px system-ui, sans-serif';
  const lines = state.log.slice(-9);
  lines.forEach((line, i) => {
    ctx.fillStyle = line.hot ? PALETTE.amber : PALETTE.text;
    ctx.fillText(line.text, x + 10, y + 40 + i * 17, w - 20);
  });
}

// Discovery banner: the moment a find lands — a centred card naming the
// world, the reward, and the sweep intel for the next target, so a
// discovery visibly changes the next move.
export function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b || state.time >= b.until) return;
  const fade = Math.min(1, (b.until - state.time) / 0.6);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = 'bold 19px system-ui, sans-serif';
  const tw = Math.max(ctx.measureText(b.title).width, ctx.measureText(b.sub).width);
  const w = tw + 44;
  const x = (VIEW.width - w) / 2;
  const y = 168;
  ctx.fillStyle = 'rgba(9, 16, 32, 0.94)';
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.5;
  ctx.fillRect(x, y, w, 64);
  ctx.strokeRect(x, y, w, 64);
  ctx.fillStyle = PALETTE.amber;
  ctx.textAlign = 'center';
  ctx.fillText(b.title, VIEW.width / 2, y + 26);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(b.sub, VIEW.width / 2, y + 48);
  ctx.restore();
}

// Sector map: full-screen overlay drawn on the canvas. Solid background:
// the HUD underneath must not ghost through and fight the map's own text.
export function drawSectorMap(ctx, state) {
  ctx.fillStyle = '#04070e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VELA REACH — SECTOR MAP', VIEW.width / 2, 48);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Click a linked system to warp (fuel cost shown). Deep Reach systems (2+ hops from Kestrel) pay +50% per survey. M or Esc to close.', VIEW.width / 2, 72);
  // Nearest live contract deadline, under the subtitle, so the map is also
  // where the player judges "can I afford this detour before Sol X?".
  const dl = nearestDeadline(state.economy, state.sol);
  if (dl) {
    ctx.fillStyle = dl.solsLeft < 2 ? PALETTE.coral : PALETTE.amber;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`⏱ Contract: ${dl.mission.name} — due Sol ${dl.mission.deadline.toFixed(1)} (${dl.solsLeft.toFixed(1)} Sol left)`, VIEW.width / 2, 94);
  }
  ctx.textAlign = 'left';
  // Lanes.
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (const [a, b] of state.sector.lanes) {
    const A = state.sector.systems[a];
    const B = state.sector.systems[b];
    ctx.beginPath();
    ctx.moveTo(A.mapX, A.mapY);
    ctx.lineTo(B.mapX, B.mapY);
    ctx.stroke();
  }
  // Slingshot lane: a gold dashed gravity stream from the current system
  // to the slingshot target, so the route intel is visible on the map.
  // No text rides on the lane itself: the route preview box below names
  // the slingshot (and its discount), and a floating label would collide
  // with the system names on any horizontal lane.
  if (state.intel && state.intel.slingshotTo !== null && state.intel.slingshotTo !== state.systemIndex) {
    const A = state.sector.systems[state.systemIndex];
    const B = state.sector.systems[state.intel.slingshotTo];
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(A.mapX, A.mapY);
    ctx.lineTo(B.mapX, B.mapY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Route highlight: the hovered preview's actual hops, drawn as a cyan
  // dashed polyline through each system on the path. The gold slingshot
  // lane is a straight bonus stream; this is the road itself — the two
  // must never be mistaken for one direct connection.
  if (state.mapHoverRoute && state.mapHoverRoute.path.length > 1) {
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    state.mapHoverRoute.path.forEach((idx, i) => {
      const s = state.sector.systems[idx];
      if (i === 0) ctx.moveTo(s.mapX, s.mapY);
      else ctx.lineTo(s.mapX, s.mapY);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 1; i < state.mapHoverRoute.path.length - 1; i++) {
      const s = state.sector.systems[state.mapHoverRoute.path[i]];
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.mapX, s.mapY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Systems.
  for (const s of state.sector.systems) {
    const surveyed = s.planets.filter((p) => p.surveyed).length;
    const isCurrent = s.index === state.systemIndex;
    ctx.fillStyle = isCurrent ? PALETTE.amber : s.starColor;
    ctx.beginPath();
    ctx.arc(s.mapX, s.mapY, isCurrent ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    if (isCurrent) {
      ctx.strokeStyle = PALETTE.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.mapX, s.mapY, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Rich deposit marker: a gold diamond on the system that pays double ore.
    if (state.intel && state.intel.depositSystem === s.index) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', s.mapX, s.mapY - 18);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, s.mapX, s.mapY + 30);
    ctx.fillStyle = surveyed > 0 ? PALETTE.green : PALETTE.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${surveyed}/3 surveyed${s.station ? ' · ⬢ station' : ''}${s.deep ? ' · DEEP +50%' : ''}`, s.mapX, s.mapY + 45);
    // Climate identity: each system names its sky on the map, with the
    // scan slowdown where it applies — the far systems look like different
    // territory before you ever warp there.
    if (s.climate) {
      ctx.fillStyle = '#c3ccff';
      ctx.font = '11px system-ui, sans-serif';
      const slow = s.climate.scanFactor > 1 ? ` · scan ×${s.climate.scanFactor}` : '';
      ctx.fillText(`${s.climate.name}${slow}`, s.mapX, s.mapY + 60);
    }
    ctx.textAlign = 'left';
  }
  // Route preview: hovering ANY system shows the whole route there — path,
  // hops, total fuel, transit time and the survey reward waiting at the
  // end, computed by the same route.js the warp itself charges. A warp
  // still only moves one hop; the preview is the plan, the hop is the step.
  if (state.mapHoverRoute) {
    const summary = routeSummary(state.mapHoverRoute);
    ctx.font = 'bold 14px system-ui, sans-serif';
    const w = Math.min(VIEW.width - 80, ctx.measureText(summary).width + 32);
    const x = (VIEW.width - w) / 2;
    const y = VIEW.height - 104;
    ctx.fillStyle = 'rgba(9, 16, 32, 0.95)';
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, 52);
    ctx.strokeRect(x, y, w, 52);
    ctx.fillStyle = PALETTE.amber;
    ctx.textAlign = 'center';
    ctx.fillText(summary, VIEW.width / 2, y + 22);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Full route preview — warp moves one linked hop at a time', VIEW.width / 2, y + 41);
    ctx.textAlign = 'left';
  }
  // Warp cost hint for the hovered LINKED system only: hovering a far
  // system previews the whole route (box above), but a click can only warp
  // one linked hop — showing a single-hop price for an unlinked system
  // would be a lie, so the line stays hidden there.
  if (state.mapHover != null && linkedSystems(state.sector, state.systemIndex).has(state.mapHover)) {
    const target = state.sector.systems[state.mapHover];
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Warp to ${target.name}: ${state.mapHoverCost} fuel`, VIEW.width / 2, VIEW.height - 30);
    ctx.textAlign = 'left';
  }
}
