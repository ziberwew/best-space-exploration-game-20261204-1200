# best-space-exploration-game-20261204-1200

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ziberwew/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ziberwew/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**STELLAR DRIFT — 12-System Grand Survey: 36 Planets, 9 Ship Upgrades, 40+ Discoveries, Fuel-Route Trading.** Pilot the survey ship SSV Wayfinder across the Vela Reach: scan and survey 24 target worlds, mine asteroid ore, trade at stations with differing prices, install 9 ship upgrades across 3 tracks, finish 6 mission contracts, dodge solar flares and pirate drones — and complete the Grand Survey before your fuel, hull, or luck runs out.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrows thrust and steer (the ship drifts — plan your burns), hold **E** near a planet to scan it, click to fire the mining laser, **F** to dock at a station, **M** for the sector map (click a linked system to warp), **C** for the Codex of discoveries, **H** for help. Static files only — no build step, no network request.

## Systems

- **Exploration:** 12 star systems, 36 procedurally drawn planets (10 kinds: ocean, desert, jungle, ice, volcanic, gas giant, ringed giant, crystal, barren, storm), 24 survey targets, a 43-entry Codex (36 planets + 7 anomalies, seed 7) with a discovery log.
- **Fuel & route decisions:** thrust and warp burn fuel; gas giants refill it free by scooping; stations sell it. Running dry means a costly rescue tug (−120 CR + half your ore, only 30 fuel back). Systems 2+ lane hops from Kestrel are the Deep Reach and pay +50% per survey (68 CR vs 45 CR) — a far trip is a priced decision, shown on the sector map before you leave.
- **Discovery intel:** every survey returns route-changing intel — a rich ore deposit (ore pays double in that system's belt) or a slingshot lane (next 2 warps to that system cost half fuel, expiring 6 Sol after it is charted). Every 4th discovery charts a lane to a far Deep Reach system instead of the next target. Intel is visible in the world: a gold gravity stream on the sector map, gold-rimmed belt rocks and pulsing ore in the deposit system, and a permanent INTEL line on the HUD.
- **Route preview:** hover any system on the sector map (**M**) and the map shows the whole route there — path, hops, total fuel, transit time (~0.4 Sol per hop) and the survey reward waiting at the destination — computed by the same module (`route.js`) that charges the warp itself, so the preview can never disagree with the price. The hovered route is also drawn on the map as a cyan dashed polyline through each hop, distinct from the gold slingshot lane. The estimate is expiry-aware: a slingshot discount only counts if the lane is still alive when that hop is flown, otherwise the preview warns "SLINGSHOT EXPIRES EN ROUTE". A click still warps only one linked hop at a time.
- **Contract deadlines:** every contract has a deadline window (12–24 Sol) that starts when you accept it. Finish after the due Sol and it expires unpaid — the nearest deadline is on the HUD and on the sector map, red under 2 Sol. Contracts pay a +50 CR early bonus when finished before Sol 10.
- **Climates & weather:** each system has its own climate by lane-depth — Calm Expanse, Trade Winds, Ion Storms, Ember Reaches, Void Gale — with its own sky tint, drifting weather particles and planet weather lines. Storms slow surveys (×1.25–×1.35) and feed solar flares (up to ×1.8 as often), while ion interference scatters pirate fire — so the far systems feel like new territory, not just a bigger bonus. While a survey runs, the stabilisers hold the ship on station.
- **Economy:** mine asteroids for ore, sell where the price is best (station prices differ), spend credits on 9 upgrades (Engine / Scanner / Cargo-Hull, 3 tiers each).
- **Missions & hazards:** 6 contracts (survey censuses, ore delivery, anomaly charting, pirate sweep), solar-flare warnings, pirate drones that shoot back.

## Layout

- `game/index.html` — page + HUD panels
- `game/src/config.js` — all tuning: fuel, ship, scanner, trade, upgrades, missions
- `game/src/world.js` — deterministic sector generation (seed 7), climates + planet weather
- `game/src/ship.js` — Newtonian thrust/drift physics, fuel, hull, cargo, survey hold-station
- `game/src/scan.js` — scanner, survey progress (weather-slowed), Codex, shared target selector, Deep Reach rewards
- `game/src/route.js` — the one route module: lane paths, warp costs, full-route previews (fuel / time / reward)
- `game/src/discovery.js` — survey intel: rich deposits, slingshot lanes (6-Sol expiry), warp-cost rules
- `game/src/combat.js` — pirate drones, mining laser, ore pickups
- `game/src/hazards.js` — solar flares, planet collisions, gas-giant scooping
- `game/src/economy.js` — credits, ore trading, upgrades, contracts with deadlines
- `game/src/input.js` — keyboard + mouse, edge-triggered keys, logical-point helper
- `game/src/render.js` — canvas drawing: starfield, planets, ship, HUD, sector map with route preview, weather
- `game/src/ui.js` — station / codex / help / results panels (deadlines shown in station contracts)
- `game/src/audio.js` — WebAudio synth effects (no audio files)
- `game/src/shots.js` — scripted `?shot=` states for the screenshots
- `game/src/main.js` — game loop, state machine, boots straight into gameplay
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`

## Screenshots

`1-play.jpg` (cover) — mid-flight beside the surveyed ringed giant Kestrel II, pirate drone closing in, slingshot intel on the HUD; `2-scan.jpg` — scanning volcanic world Kestrel III at 58%; `3-map.jpg` — sector map open, full route preview to Tarn (Deep Reach) with slingshot lane, system climates and the live contract deadline; `4-survey.jpg` — Grand Survey complete, final score 3420, CODEX 32/43, rank A.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ecrey62w&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
