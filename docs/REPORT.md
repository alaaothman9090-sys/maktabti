# REPORT — «زمان» after the first build (2026-12-09)

## What is live
`https://alaaothman9090-sys.github.io/maktabti/app/` (the old site at `/maktabti/` is untouched).

| place | what it does | shipped |
|---|---|---|
| الحارة (hub) | street-level 3D walk down an old Cairo alley at the real time of day; tap a shop to fly to its door; signs light up at night; optional sound (wind, pigeons, swifts, crickets) | 744a06e, 68a99d3, 8f23842 |
| كشك الجرايد | a daily old-style newspaper whose news is your own memories; story, proverb, classified ads | c2cc7da |
| سور الأزبكية | procedurally generated vintage covers (7 layout families, 8 motifs), paper reader, صندوق الدنيا | 6354bbd |
| أوضتي | tear-off wall calendar, B/W TV with 9 programmes then «انتهى الإرسال», sepia album, settings drawer | 7e3fdce |
| القهوة | face-down tea game synced by clock + 4-digit code (no server), shared cube-shadow puzzle | 546f363 |
| الورشة | 3D pottery wheel: calm drags shape, fast flicks collapse; kiln, glaze, shelf; your pots stand outside its door in the alley | 5eb36df |
| السطوح | rooftop at the real time with the real moon; «اطلع بص» moon guide with compass and a dark screen; paper kite that lands after 2 minutes | 58ddb77 |
| البوستة | slow letters: write, design a stamp, seal it, send it as a link that arrives now, tomorrow morning or in a week; a drawer for letters you keep | e2ac5e0 |
| بيت جدّو | «شريط العيلة»: record the elders' stories in their own voice on a cassette deck, one question card at a time; tapes stay on the phone | 98919b5 |
| الجنينة | a «قريّب» board and a closed gate in the alley (waiting for Codex) | — |

## Numbers (facts, measured here)
- App size: 79 files, 2,396 KB including fonts, three.js and gsap. Works offline after the first visit (own SW).
- Tests: 56 Playwright tests pass on the exact tree that was pushed (smoke for every place + per-place specs).
- 3D budget: alley ~35k triangles per pass on `high`; workshop 18 draw calls and ~31.5k triangles.
- Content: 93 stories, 5 novels, 7 bios ship; 118 items held for review (`app/packs/held.json`).
- Measured on SwiftShader in a container, not on a phone. Real-phone speed is **not measured yet** (backlog Z-20).

## How it was built
- Coordinator (Claude Code) built the core, the alley and the kiosk, and reviewed, tested and shipped each place.
- Four Claude subagents built books, room, café and workshop on exclusive files. All four stopped once when the
  5-hour usage limit ran out; they were resumed two at a time.
- Codex: three self-contained tasks are ready (`docs/codex/01-garden.md`, `02-folk-sayings.md`, `03-qr-encoder.md`).
  No Codex PR has arrived yet.

## Honest limits
- Face-down detection in the café and the roof's compass are untested on real phones (sensor conventions differ between iOS and Android).
- Roof sky maths checked against suncalc and astronomy-engine over 45 cases: moon within 0.07°, rise/set to the minute in Cairo.
- The alley's first visit downloads ~2.4 MB; on a slow connection that takes time before the 3D appears.
- The engine still converts about one book a day on the free tiers (AUDIT #6); the book wall shows its 3 books.
- Two novels (n1, n8) are held only for one quoted verse or hadith line each (backlog Z-13).
- The workshop does not count toward «وقت رجعلك»: shaping clay on a screen is still screen time.

## Decisions waiting on the owner (one at a time)
1. Make `/maktabti/` open «زمان» (Z-21).
2. Engine fixes from the audit (Z-15).
3. Old root `sw.js` ignores `/app/` (Z-14).
4. Releasing held content: n1/n8 wording, nasser and hitler bios, and a verified Quran/hadith dataset for الزاوية (Z-13, Z-19).
