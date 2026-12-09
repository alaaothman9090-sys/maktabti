# REPORT — «زمان», all ten places live (2026-12-09)

## What is live
`https://alaaothman9090-sys.github.io/maktabti/` now opens «زمان» (it redirects to `/maktabti/app/`, c84bcf3). The old site
stays at `/maktabti/classic.html`, and its old service worker retires itself so returning visitors see the new site.

| place | what it does | shipped |
|---|---|---|
| الحارة (hub) | street-level 3D walk down an old Cairo alley at the real time of day; tap a shop to fly to its door; signs light up at night; optional sound (wind, pigeons, swifts, crickets) | 744a06e, 68a99d3, 8f23842 |
| كشك الجرايد | a daily old-style newspaper whose news is your own memories; story, proverb, classified ads | c2cc7da |
| سور الأزبكية | procedurally generated vintage covers (7 layout families, 8 motifs), paper reader, صندوق الدنيا | 6354bbd |
| أوضتي | tear-off wall calendar with a saying or a folk proverb and its meaning, B/W TV with 9 programmes then «انتهى الإرسال», sepia album, settings drawer | 7e3fdce, 7b3a3ab |
| القهوة | face-down tea game synced by clock + 4-digit code (no server), join by scanning a QR ticket, shared cube-shadow puzzle | 546f363, 10f2e2d |
| الورشة | 3D pottery wheel: calm drags shape, fast flicks collapse; kiln, glaze, shelf; your pots stand outside its door in the alley | 5eb36df |
| السطوح | rooftop at the real time with the real moon; «اطلع بص» moon guide with compass and a dark screen; paper kite that lands after 2 minutes | 58ddb77 |
| البوستة | slow letters: write, design a stamp, seal it, send it as a link that arrives now, tomorrow morning or in a week; a drawer for letters you keep | e2ac5e0 |
| بيت جدّو | «شريط العيلة»: record the elders' stories in their own voice on a cassette deck, one question card at a time; tapes stay on the phone | 98919b5 |
| الجنينة | three real-life habits as clay pots (jasmine, basil, a little mango tree) in an old courtyard; pour to water, 6 growth stages, plants rest but never die or shrink | 0c1a126 |

## Numbers (facts, measured here)
- App size: 113 files, 2,827 KB including fonts, three.js and gsap. Works offline after the first visit (own SW).
- Tests: 73 Playwright tests pass on the exact tree that was pushed (smoke for every place, per-place specs, QR
  decoding with jsqr). A tour of all ten places on that tree logged no console errors.
- 3D budget (draw calls include the shadow pass): alley ~35k triangles per pass on `high`; workshop 18 calls,
  ~31.5k triangles; roof 21 calls, ~21k; garden fully grown 22 calls, ~51k.
- Content: 150 folk proverbs with our own explanations (`tools/data/folk_sayings.json`, validated in the PR check).
- Content: 93 stories, 5 novels, 7 bios ship; 118 items held for review (`app/packs/held.json`).
- Measured on SwiftShader in a container, not on a phone. Real-phone speed is **not measured yet** (backlog Z-20).

## How it was built
- Coordinator (Claude Code) built the core, the alley (sound, lit signs, your pots), the kiosk and the folk proverbs,
  and reviewed, tested and shipped each place on the exact tree that went to `main`.
- Claude subagents built books, room, café, workshop, roof, post, family, garden and the QR encoder on exclusive
  files. They hit the 5-hour usage limit twice and were resumed after the reset, at most two at a time.
- Codex: three tasks were written for it, but none was pasted; when the owner asked to finish everything in this
  session, Claude took them over (each task file now says so).

## Honest limits
- Untested on real phones: face-down detection (café), the compass (roof), tilt-to-water (garden), the microphone
  (family), the share sheet (post) and scanning the café QR with a phone camera. All pass in headless Chromium.
- Roof sky maths checked against suncalc and astronomy-engine over 45 cases: moon within 0.07°, rise/set to the minute in Cairo.
- The alley's first visit downloads ~2.8 MB; on a slow connection that takes time before the 3D appears.
- The engine still converts about one book a day on the free tiers (AUDIT #6); the book wall shows its 3 books.
- Two novels (n1, n8) are held only for one quoted verse or hadith line each (backlog Z-13).
- The workshop does not count toward «وقت رجعلك»: shaping clay on a screen is still screen time.

## Decisions waiting on the owner (one at a time)
1. Engine fixes from the audit (Z-15).
2. Releasing held content: n1/n8 wording, nasser and hitler bios, and a verified Quran/hadith dataset for الزاوية (Z-13, Z-19).
