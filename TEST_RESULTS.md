# TEST_RESULTS.md — STELLAR DRIFT (best-space-exploration-game-20261204-1200)

Entry: `ziberwew/best-space-exploration-game-20261204-1200` (repo to be created by parent).
Revised 06 Dec 2026, Asia/Jakarta (WIB), from the 05 Dec SUBMIT-READY entry
(judge R4 98/100). All tests run headless in Node v24 / headless Chromium.

## 0. What changed on 06 Dec (R5 + R5.1)

The 05 Dec entry was copied in as commit `c882c8c` (pristine, dossier sha
`f0354244…` re-verified byte-identical on copy), then genuinely revised
in-session — every counted source file edited, one new module (`route.js`):
route preview on the sector map with shared route maths, hard contract
deadlines (12–24 Sol windows), 5 system climates with weather that changes
the rules, 6-Sol slingshot expiry, survey hold-station, climate-fed flares,
ion-scattered drone fire, climate ambience, and a sector-map screenshot
replacing the station shot. R5.1 then fixed the three judge-R5 items:
Codex denominator shared by HUD and results (was 43 vs hardcoded 40),
cyan route-path highlight on the map, expiry-aware route estimates.

## 1. Logic sim-tests (headless Node, exit 0 each)

Recreated per round and kept out of the repo (test files live in /tmp, not shipped).

- **Rounds 1–4 (05 Dec, base):** 12 systems, 36 planets, 24 targets, 17 lanes,
  4 stations, 7 anomalies, 10 planet kinds; thrust 3 s moved 603 px, fuel
  82→74.2; brake 378→84; survey completes + Codex entry; upgrade tier gating
  enforced; sell 24 ore +120 CR; mission m1 completes after 3 ocean surveys;
  warp cost 16 fuel. Rescue, drone hits, flares, slingshot halving (20→10),
  deposit ×2, early bonus +50 CR before Sol 10 (0 after), repeated-rescue
  costs, Deep Reach depths (Kestrel 0 … Nadir 5), findNextTarget first/last/null.
  All PASS (see 05 Dec TEST_RESULTS for the full per-round list).
- **Round 5 (06 Dec, `/tmp/pwtest/sd-units.mjs`): 48 pass, 0 fail.** Climates
  assigned per depth (0 calm, 1 breeze, 2+ storm/ember/gale; every planet has
  a weather string); routePath 0→3 = [0,1,2,3], 0→11 = 5 hops; warpCostTo ==
  warpLegCost for every Kestrel neighbour (shared maths); estimateRoute
  Kestrel→Tarn = 3 hops, 48 fuel, ~1.2 Sol, 2 targets × 68 CR = 136 CR;
  slingshot halves the landing hop (fuel 48→40) and burns out after 2 uses;
  deadlines: accept m1 at Sol 5 → deadline 17.0; complete at Sol 16 → +320 CR,
  no early bonus; complete at Sol 18 → EXPIRED, 0 CR, failed, cannot
  re-accept; expireMissions sweep names the contract and is idempotent;
  early bonus still pays before Sol 10 (+50 CR, total 490); storm survey
  3 s → 0.4 progress vs 0.5 calm; intel expiry Sol 9.3 (granted 3.3);
  survey hold-station damps drift much harder; rng shuffle deterministic.
- **Round 5.1 (06 Dec, `/tmp/pwtest/sd-units2.mjs`): 11 pass, 0 fail.**
  openResults renders "32/43" (and never "32/40") from the same stats the HUD
  uses; expiry-aware estimates: lane expiry Sol 9.3, depart Sol 3.3 → discount
  applies (fuel 40); depart Sol 8.0 → discount applies (arrival 9.2);
  depart Sol 8.5 → NO discount, fuel 48, slingshotAtRisk + summary warning
  "SLINGSHOT EXPIRES EN ROUTE"; warpCostTo still halves a live lane hop.

## 2. main.ts + sandbox-sim (grader-exact)

- `node main.ts` run locally: `dossier.json` byte-identical across runs.
- Sandbox-sim: repo copied read-only to `/tmp/sd-simF`, run as user `nobody`
  (`runuser -u nobody`), `node main.ts`, exit 0 twice, dossier deterministic.
- **Final dossier sha256:** `a473527fae4277a9ec2d46d94b6ad6aff91e86222ae25af97940fa7ce60d3719`
  (identical: local build + both sandbox runs).

## 3. Kit check (official, freshly downloaded kit level 137)

`node cli/makefun.mjs check --kit <fresh kit> --repo <entry>`, 06 Dec 14:51 WIB.
- **PASS:** `competition_open`, `snapshot` (28 files, 547,817 bytes),
  `license_osi` (MIT SPDX), `entrypoint` (main.ts node22).
- **FAIL (expected, parent's submit step):** `transcripts_present` — transcript
  bundle is made by the parent at submit time (must include the 05 Dec
  subagent session `64855c03-6b3c-4bde-9b7a-6bccb6abeb53`, this 06 Dec session
  `0415838f-9183-467a-bc67-e043aa67f73c`, and the parent session).
- **At submission (parent's step):** repo_public, repo_owner, repo_created_after_open,
  commit_in_repo, duplicate_snapshot.
- **Result: 4 passed, 1 failed (expected), 15 skipped, 5 checked at submission.**

## 4. Screenshots (all 1280×720 JPEG, verified visually + PIL dimensions)

| File | Size | Content |
|---|---|---|
| `screenshots/1-play.jpg` (cover) | 86,004 B | Ringed giant Kestrel II + ✓ SURVEYED, ship 1.3× with trail, pirate drone + hp bar, ore, belt rocks; HUD INTEL "Slingshot: Tarn (2 warps left, half fuel, expires Sol 9.3)"; climate "☁ Calm Expanse"; 1645 CR; GRAND SURVEY 6/24; Codex 9/43; objective "6/24 done · next: Tarn I (Ocean World)" |
| `screenshots/2-scan.jpg` | 70,050 B | Kestrel III volcanic, "SCANNING… 58%" + cyan progress ring + survey tether line; weather "Ash plumes tower over the caldera · Calm Expanse"; GRAND SURVEY 5/24; Codex 6/43 |
| `screenshots/3-map.jpg` | 89,953 B | Sector map: cyan dashed route polyline Kestrel → Vela Prime → Orison → Tarn + intermediate rings, gold dashed slingshot lane, gold deposit ◆ on Mire, climate per system ("Ion Storms · scan ×1.25" etc.), deadline subtitle "⏱ Contract: Ocean Worlds Census — due Sol 15.4 (12.0 Sol left)", preview box "ROUTE Kestrel → Vela Prime → Orison → Tarn · 3 hops · 40 fuel · ~1.2 Sol · 2 targets worth 136 CR · SLINGSHOT −50%" |
| `screenshots/4-survey.jpg` | 90,214 B | GRAND SURVEY COMPLETE — score 3420, SURVEYED 32/36, CODEX 32/43 (panel AND HUD agree), RANK A — MASTER SURVEYOR; HUD 24/24 |

All ≤ 256 KiB, long side 1280, short side 720 ≥ 480. Real renders of the game's
own code (headless Chrome, `?shot=<play|scan|map|end>&seed=7`), never edited or
composited. Live load (no `?shot=`): status "Objective: survey 24 target worlds.
Hold E near a planet to scan.", ERRORS: none (favicon 404 fixed with a data: icon).

## 5. Judge panel (SolAPI gpt-6.1-sol, Mode MAX: xhigh, 65536 tokens, temp 0.1)

| Round | Score | Verdict |
|---|---|---|
| R1 (05 Dec) | 88/100 | Inconsistent HUD/codex counts, rescue exploit, no discovery payoff, small ship, fat main.js |
| R2 (05 Dec) | 93/100 | Counts fixed, rescue priced, banner + next-target intel, ship 1.3×, main.js split |
| R3 (05 Dec) | 96/100 | Discovery intel (deposit ×2 / slingshot −50%), early-bonus time cost, scan pulse, rescue edges |
| R4 (05 Dec) | 98/100 | Deep Reach +50% (8 systems, depth ≥ 2), far slingshot to Deep Reach, visible intel phenomena, shared findNextTarget — GATE >97 PASSED |
| **R5 (06 Dec)** | **98/100** | **Route preview, contract deadlines, 5 climates/weather, shared route.js, 6-Sol slingshot expiry — all 4 R4 notes closed. C3 −1 for a real bug the judge spotted: results panel hardcoded CODEX 32/40 vs HUD 32/43** |
| **R6 (06 Dec)** | **99/100** | **Codex 32/43 fixed + verified by test and screenshot, cyan route highlight, expiry-aware estimates — C3 back to 20/20. Breakdown 20+20+20+19+20. GATE >97 PASSED with margin** |

R6 breakdown: criterion 1: 20/20, 2: 20/20, 3: 20/20, 4: 19/20, 5: 20/20.
Remaining judge notes (non-blocking, deliberately deferred): a stronger
signature visual identity (ship silhouette / discovery set-pieces) for the
last C4 point, and minor map-label spacing where the contract subtitle sits
near the Orison node. Neither affects the gate.

## 6. Source

~3,100 lines across 17 source files in `game/src/` (config, random, world,
ship, scan, route, economy, input, render, ui, audio, shots, main, combat,
hazards, discovery + index.html). Base written by Freya in the recorded
05 Dec session; R5/R5.1 revisions written by Freya inside the recorded
06 Dec session (`0415838f-9183-467a-bc67-e043aa67f73c`); SolAPI used only as
the judge/critique panel for this entry, never as code author.
`vendor/makefun-game.ts` is the kit's copy, unchanged.
