# WINNER-PATTERN — best-space-exploration-game-20261204-1200 (STELLAR DRIFT, v2 — 06 Des 2026)

Bounty: "Make the best space exploration game", $175 (1st $35), blind rounds, tutup 07 Des 2026 19:00 WIB.
R1 cutoff 05 Des 13:00 WIB (lewat), R2 cutoff 06 Des 07:00 WIB (lewat), R3 cutoff 07 Des 01:00 WIB — target submit malam 06 Des, sebelum R3.
Kit segar diunduh ulang 06 Des 14:46 WIB (level 137) dari https://make.fun/c/best-space-exploration-game-20261204-1200/kit
(bundle sha256 3792b3f2…add0fd, cocok dengan requirements.json).

## Blind — tidak ada leaderboard
Ranks 1–5 tidak terlihat (entries: []). Pola diambil dari bounty sejenis yang sudah diputus
(survival/arcade/racing, skill makefun-bounty + SPECS.md Blueprint C) + kriteria juri di RULES.txt
+ 6 ronde judge internal SolAPI atas entry ini sendiri (88 → 93 → 96 → 98 → 98 → 99).

## Kriteria juri (RULES.txt, urut penting)
1. Game eksplorasi luar angkasa LENGKAP di screenshot: kapal/rover di peta luar angkasa/permukaan,
   planet/situs yang layak dicapai, angka resource, log penemuan.
2. Fun & depth: fuel + waktu membuat rute jadi keputusan, discovery mengubah langkah berikut,
   peta menghargai yang pergi lebih jauh.
3. Feel & polish: thrust/drift terlihat, scan yang menjawab, discovery yang "landing".
4. Look & originality: planet/bintang/permukaan terbaca sebagai tempat dalam satu frame,
   siluet kapal yang dikenal, UI sesuai fiksi. Dilarang meniru game komersial.
5. Struktur: source terpecah per file dengan satu tugas jelas, nama file/fungsi sesuai tugas.

## Pola pemenang game (skill + blueprint C)
- Cover = frame gameplay TERPADAT (bukan menu/title); boot langsung ke gameplay (auto-start).
- ≥3 sistem progresi berlapis dengan angka konkret di judul.
- ≥1 screenshot menunjukkan momen terdalam (upgrade-choice / hasil S-rank dengan skor).
- Screenshot terang, detail, aksi dekat — jangan ada ruang gelap kosong yang dominan.
- Judul = spec sheet: teknik + angka konkret terbesar.
- Dossier judge view cuma 1.536 token: judge melihat game hampir seluruhnya lewat screenshot
  (contact sheet: cover besar di atas, sisanya kecil di bawah) + outline nama file/fungsi.
  → nama file & fungsi harus deskriptif; screenshot harus terbaca saat dikecilkan.
- Angka yang sama harus SAMA di semua tampilan (pelajaran R5: panel hasil pernah hardcode
  CODEX /40 sementara HUD /43 — satu sumber data untuk tiap angka, plus unit test yang
  membandingkan kedua tampilan pada state yang sama).

## Gate kit (RULES.txt — diverifikasi mekanis sebelum submit)
- game/: file biasa saja, ≤993 entri, ≤48 MiB, index.html ≤1 MiB, tanpa network (semua ref data: atau file di game/).
- screenshots/: 3–4 gambar, masing-masing ≤256 KiB, long side ≤1280, short side ≥480.
- dossier.json byte-identik dengan buildDossier (vendor/makefun-game.ts, kit, tidak diubah).
- main.ts stdlib-only, jalan 2x di sandbox (read-only /bot, /output tulis, 10 detik) → byte sama.
- Transkrip: min authored 30% (target ≥95% game), min 5 assistant turns, min 2 writes/file revisi.
  Revisi 06 Des menyentuh SEMUA file counted di dalam sesi terekam (bukan tempel byte-identical).

## Desain: STELLAR DRIFT (orisinal, bukan tiruan entry lain)
Kapal survei SSV Wayfinder menjelajahi sektor Vela Reach: 12 sistem bintang, 36 planet.
Loop: terbang (thrust + drift inertia) → scan planet → survey → jual data/ore → upgrade kapal → misi.
Sistem progresi berlapis (5):
1. Eksplorasi: 12 sistem, 36 planet, 24 target survei, Codex 43 penemuan (36 planet + 7 anomali, seed 7).
2. Fuel & rute: fuel terbakar saat thrust & warp (14 + 2,2 × jarak sektor); rute = keputusan
   (hemat vs jauh); pratinjau rute di peta menampilkan hop, total fuel, waktu transit
   (~0,4 Sol/hop) dan hadiah survei di tujuan — dihitung modul route.js yang sama dengan
   yang membebankan warp, sadar kedaluwarsa slingshot.
3. Ekonomi/trading: tambang asteroid (ore), harga jual beda tiap stasiun, 6 kontrak misi
   berhadiah DENGAN tenggat (jendela 12–24 Sol sejak diterima; kedaluwarsa = tanpa hadiah).
4. Upgrade kapal: 3 track × 3 tier = 9 upgrade (Engine / Scanner / Cargo-Hull).
5. Iklim & cuaca: 5 iklim per kedalaman (Calm Expanse, Trade Winds, Ion Storms,
   Ember Reaches, Void Gale) — badai memperlambat survei ×1,25–×1,35, memberi makan
   flare ×1,5–×1,8, mengacaukan tembakan drone; Deep Reach membayar +50% (68 vs 45 CR).
Menang: Grand Survey — survei 24/24 target → layar hasil dengan skor (kredit + nilai survei + bonus waktu).
Art direction: deep-space navy + nebula, aksen cyan/amber, planet digambar prosedural (cincin, kawah,
gradien), jejak mesin menyala, tint langit + partikel cuaca per iklim, satu palet konsisten di semua layar.

## Judul final (spec sheet)
"STELLAR DRIFT — 12-System Grand Survey: 36 Planets, 9 Ship Upgrades, 40+ Discoveries, Fuel-Route Trading"

## File (satu tugas jelas per file — untuk outline dossier)
- game/index.html — halaman + HUD DOM
- game/src/config.js — konstanta, upgrade, harga, misi + tenggat, iklim, cuaca planet
- game/src/random.js — RNG seeded (mulberry32) + shuffle Fisher–Yates + chance
- game/src/world.js — generate sektor: 12 sistem, planet, stasiun, sabuk asteroid, anomali, iklim
- game/src/route.js — SATU modul matematika rute: path BFS, biaya warp, pratinjau rute (fuel/waktu/hadiah, sadar kedaluwarsa)
- game/src/ship.js — fisika kapal: thrust, drift, fuel, hull, cargo, hold-station saat survei
- game/src/scan.js — scanner, survey (diperlambat cuaca), codex penemuan, shared target selector
- game/src/discovery.js — survey intel: rich deposit, slingshot lane (expiry 6 Sol), aturan biaya warp
- game/src/economy.js — kredit, trading, upgrade, kontrak + tenggat + sweep kedaluwarsa
- game/src/input.js — keyboard + mouse, edge-triggered keys, logical-point helper
- game/src/render.js — gambar canvas: starfield, planet, kapal, HUD, peta sektor + pratinjau rute, cuaca
- game/src/ui.js — panel: log, codex, stasiun, misi, hasil (codexTotal dari state)
- game/src/audio.js — synth WebAudio (tanpa file) + ambience iklim
- game/src/combat.js — pirate drone (ion scatter di iklim badai), mining laser, ore pickup
- game/src/hazards.js — solar flare (interval × iklim), tabrakan, scooping gas giant
- game/src/shots.js — mode ?shot= untuk screenshot deterministik
- game/src/main.js — loop game, state machine, auto-start ke gameplay

## Screenshot (1280×720, JPEG q~0.85, masing-masing ≤256 KiB)
- 1-play.jpg (COVER, terpadat): penerbangan di tengah sistem, planet bercincin + sabuk asteroid, HUD penuh, log penemuan, INTEL slingshot + expiry.
- 2-scan.jpg: scan aktif di planet eksotis + tether stabiliser + cuaca planet + cincin progres.
- 3-map.jpg: peta sektor terbuka — polyline rute cyan, lane slingshot emas, deposit ◆, iklim tiap sistem, tenggat kontrak, kotak pratinjau rute lengkap.
- 4-survey.jpg: layar hasil Grand Survey lengkap dengan skor (CODEX 32/43 konsisten dengan HUD).

## Gate 06 Des (final)
- Judge: **R6 99/100** (20+20+20+19+20) — gate >97 LOLOS dengan margin. Riwayat: 88 → 93 → 96 → 98 → 98 → 99.
- Kit check (kit segar level 137): 4 pass / 1 expected fail (transcripts_present — parent bundle saat submit).
- Sandbox-sim: exit 0 ×2 sebagai nobody, dossier sha256 `a473527f…` identik (lokal + 2 sim).
- Unit test: R5 48/48 + R5.1 11/11 lolos.
- Screenshots: 4× 1280×720 JPEG, 70–90 KiB, diverifikasi visual.
- Commit lokal final: lihat GATE-EVIDENCE.md.
