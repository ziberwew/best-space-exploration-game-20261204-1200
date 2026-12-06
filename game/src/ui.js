// ui.js — DOM panels over the canvas: station (trade / upgrades / missions),
// codex of discoveries, help, and the Grand Survey results screen.
// Panels are plain DOM so they stay crisp and readable in screenshots.

import { UPGRADES } from './config.js';
import { orePriceAt, nextUpgrade, buyUpgrade, acceptMission, missionStatus } from './economy.js';

export function makePanels() {
  const station = document.getElementById('station-panel');
  const codex = document.getElementById('codex-panel');
  const help = document.getElementById('help-panel');
  const results = document.getElementById('results-panel');
  const toast = document.getElementById('toast');
  return { station, codex, help, results, toast };
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function showToast(panels, text, ms) {
  panels.toast.textContent = text;
  panels.toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => panels.toast.classList.remove('show'), ms || 2600);
}

export function hideAllPanels(panels) {
  for (const p of [panels.station, panels.codex, panels.help, panels.results]) {
    p.classList.remove('open');
  }
}

export function openStation(panels, state, callbacks) {
  const st = state.system.station;
  const eco = state.economy;
  const price = orePriceAt(st);
  const oreValue = eco.ore * price;
  let upgradesHtml = '';
  for (const track of ['engine', 'scanner', 'cargo']) {
    const next = nextUpgrade(eco, track);
    const owned = UPGRADES.filter((u) => u.track === track && eco.upgradesOwned.has(u.id));
    upgradesHtml += `<div class="up-track"><h4>${track.toUpperCase()} — tier ${owned.length}/3</h4>`;
    for (const u of UPGRADES.filter((x) => x.track === track)) {
      const has = eco.upgradesOwned.has(u.id);
      const isNext = next && next.id === u.id;
      upgradesHtml += `<div class="up-row ${has ? 'owned' : ''} ${isNext ? 'next' : ''}">
        <div><b>${esc(u.name)}</b><span>${esc(u.desc)}</span></div>
        ${has ? '<em>INSTALLED</em>' : `<button data-upgrade="${u.id}" ${isNext ? '' : 'disabled'}>${u.cost} CR</button>`}
      </div>`;
    }
    upgradesHtml += '</div>';
  }
  let missionsHtml = '';
  for (const m of eco.missions) {
    const status = missionStatus(m, state.sol);
    missionsHtml += `<div class="up-row ${m.failed ? 'failed' : ''}">
      <div><b>${esc(m.name)}</b><span>${esc(m.goal)} — reward ${m.reward} CR · ${m.window} Sol window once accepted</span></div>
      ${m.done ? '<em>DONE</em>' : m.failed ? '<em class="bad">EXPIRED</em>' : m.accepted ? `<em>${esc(status)}</em>` : `<button data-mission="${m.id}">ACCEPT</button>`}
    </div>`;
  }
  panels.station.innerHTML = `
    <h2>⬢ ${esc(st.name)}</h2>
    <p class="sub">Docked — refuel, sell ore, install upgrades, take contracts.</p>
    <div class="st-grid">
      <div class="st-col">
        <h3>TRADE</h3>
        <p>Ore aboard: <b>${eco.ore}</b> · price here: <b>${price} CR</b>/unit
        ${st.priceFactor > 1 ? '▲ above average' : st.priceFactor < 0.85 ? '▼ below average' : '· average'}</p>
        <p><button data-action="sell" ${eco.ore === 0 ? 'disabled' : ''}>SELL ALL ORE — ${oreValue} CR</button></p>
        <p>Fuel: <b>${Math.round(state.ship.fuel)}%</b> · 2 CR per unit</p>
        <p><button data-action="fuel10">+10 FUEL — 20 CR</button>
        <button data-action="fuelfull">FILL TANK</button></p>
        <p class="dim">Credits: <b>${eco.credits} CR</b></p>
      </div>
      <div class="st-col"><h3>SHIP UPGRADES — 9 TOTAL</h3>${upgradesHtml}</div>
      <div class="st-col"><h3>CONTRACTS — 6 AVAILABLE</h3><p class="dim">Finish a contract before Sol 10 for a +50 CR early bonus. Every contract also has a deadline — accept it and the clock starts; finish after the due Sol and it expires unpaid. A fast route and a rich route are a real trade-off.</p>${missionsHtml}</div>
    </div>
    <p><button data-action="undock">UNDOCK [F]</button></p>`;
  panels.station.classList.add('open');
  panels.station.querySelectorAll('[data-upgrade]').forEach((b) => {
    b.addEventListener('click', () => {
      const def = buyUpgrade(eco, b.dataset.upgrade);
      if (def) { callbacks.onBuy(def); openStation(panels, state, callbacks); }
      else showToast(panels, 'Not enough credits or tier locked.');
    });
  });
  panels.station.querySelectorAll('[data-mission]').forEach((b) => {
    b.addEventListener('click', () => {
      if (acceptMission(eco, b.dataset.mission, state.sol)) { callbacks.onAccept(b.dataset.mission); openStation(panels, state, callbacks); }
    });
  });
  panels.station.querySelectorAll('[data-action]').forEach((b) => {
    b.addEventListener('click', () => callbacks.onStationAction(b.dataset.action));
  });
}

export function openCodex(panels, codex, total) {
  let rows = '';
  if (codex.entries.length === 0) {
    rows = '<p class="dim">No discoveries yet. Fly to a planet and hold E to scan it.</p>';
  } else {
    for (const e of codex.entries) {
      rows += `<div class="up-row"><div><b>${esc(e.name)}</b> — ${esc(e.label)}
        <span>${esc(e.note)} · +${e.reward} CR · Sol ${e.sol.toFixed(1)}${e.weather ? ` · ${esc(e.weather)}` : ''}</span></div></div>`;
    }
  }
  panels.codex.innerHTML = `
    <h2>✦ CODEX OF DISCOVERIES — ${codex.entries.length}/${total}</h2>
    <p class="sub">Every surveyed world and charted anomaly, logged with its story.</p>
    ${rows}
    <p><button data-action="close">CLOSE [C]</button></p>`;
  panels.codex.classList.add('open');
  panels.codex.querySelector('[data-action="close"]').addEventListener('click', () => {
    panels.codex.classList.remove('open');
  });
}

export function openHelp(panels) {
  panels.help.innerHTML = `
    <h2>HOW TO PLAY — STELLAR DRIFT</h2>
    <p class="sub">Survey all 24 target worlds of the Vela Reach to complete the Grand Survey.</p>
    <div class="help-grid">
      <div><h3>FLY</h3><p>WASD / arrows: thrust &amp; steer. S brakes. The ship drifts — plan your burns, fuel is finite.</p></div>
      <div><h3>SCAN</h3><p>Fly inside scanner range of a planet and hold <b>E</b>. Surveyed worlds pay 45 CR and fill the Codex.</p></div>
      <div><h3>MINE</h3><p>Click to fire the laser at asteroids. Ore floats free — fly over it to collect, sell at stations.</p></div>
      <div><h3>WARP</h3><p>Press <b>M</b> for the sector map. Hover any system for the full route preview — hops, total fuel, transit time, survey reward waiting there. Click a linked system to warp one hop — it costs fuel, further costs more.</p></div>
      <div><h3>CONTRACTS</h3><p>Contracts pay on completion — but every one has a deadline once accepted (12–24 Sol). Finish after the due Sol and it expires unpaid. The nearest deadline is on the HUD and the map.</p></div>
      <div><h3>WEATHER</h3><p>Each system has a climate — Calm Expanse, Trade Winds, Ion Storms, Ember Reaches, Void Gale. Storms slow surveys (×1.25–×1.35) and feed solar flares, but Deep Reach surveys pay +50%.</p></div>
      <div><h3>SURVIVE</h3><p>Solar flares damage the hull — dock or keep distance. Pirate drones shoot back. Gas giants refill fuel free.</p></div>
      <div><h3>WIN</h3><p>Survey 24/24 targets, upgrade the ship (9 upgrades), finish contracts (6 missions) for the best score.</p></div>
    </div>
    <p><button data-action="close">CLOSE [H]</button></p>`;
  panels.help.classList.add('open');
  panels.help.querySelector('[data-action="close"]').addEventListener('click', () => {
    panels.help.classList.remove('open');
  });
}

export function openResults(panels, stats) {
  panels.results.innerHTML = `
    <h2>★ GRAND SURVEY COMPLETE ★</h2>
    <p class="sub">All 24 target worlds of the Vela Reach surveyed.</p>
    <div class="res-grid">
      <div><span>FINAL SCORE</span><b>${stats.score}</b></div>
      <div><span>SURVEYED</span><b>${stats.surveyed}/36</b></div>
      <div><span>CODEX</span><b>${stats.codex}/${stats.codexTotal ?? 43}</b></div>
      <div><span>CREDITS EARNED</span><b>${stats.creditsEarned}</b></div>
      <div><span>TIME</span><b>Sol ${stats.sol.toFixed(1)}</b></div>
      <div><span>CONTRACTS DONE</span><b>${stats.missions}/6</b></div>
      <div><span>UPGRADES</span><b>${stats.upgrades}/9</b></div>
      <div><span>RANK</span><b>${stats.rank}</b></div>
    </div>
    <p class="sub">The Wayfinder's survey is beamed home. The Reach is mapped — thanks to you, Surveyor.</p>
    <p><button data-action="again">FLY AGAIN [R]</button></p>`;
  panels.results.classList.add('open');
  panels.results.querySelector('[data-action="again"]').addEventListener('click', () => {
    location.reload();
  });
}

export function rankFor(score) {
  if (score >= 4000) return 'S — LEGENDARY SURVEYOR';
  if (score >= 3000) return 'A — MASTER SURVEYOR';
  if (score >= 2200) return 'B — SENIOR SURVEYOR';
  if (score >= 1500) return 'C — SURVEYOR';
  return 'D — ROOKIE SURVEYOR';
}
