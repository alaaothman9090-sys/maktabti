# PROGRESS — state file (read this first after any restart)

Brief: `docs/prompts/claude-code-reboot.md`. Coordination: `docs/COORDINATION.md` (from phase 4).

## Current phase
**5 — Ship, done; now adding many books (Z-23).** All ten places are live and `/maktabti/` opens «زمان» (c84bcf3). Final report: `docs/REPORT.md`. What remains needs the owner: engine fixes (Z-15), held content (Z-13, Z-19), a real-phone check (Z-20).

## Done
- 2026-12-09: the owner approved Z-21. `/maktabti/` now redirects to `/maktabti/app/` (keeping `?query` and `#/route`); the old app lives on at `/maktabti/classic.html`; the old cache-first root `sw.js` is now a kill switch that deletes its caches, unregisters and reloads open pages, so returning visitors land in «زمان» (Z-14). Checked with a copy of the old site on a local port: after the deploy the old worker is gone and only the `zaman-v1` cache remains. `tests/root.spec.js` (2 tests).
- 2026-12-09: all ten places are live. Garden shipped (0c1a126), QR join in the café (10f2e2d), toast fix. Tour of every place on the shipped tree: no console errors. `docs/REPORT.md` updated.
- 2026-12-09: the owner asked to finish the whole project in this session, so the coordinator took the Codex queue over. Folk proverbs shipped (7b3a3ab): 150 items in `tools/data/folk_sayings.json`, validated by `tools/check_folk_sayings.py` (also in the PR check), shown on the calendar and in the kiosk with their meaning. Garden and QR are being built by Claude subagents.
- 2026-12-09: «بيت جدّو» shipped (98919b5): «شريط العيلة», a cassette deck to record elders' stories with 24 original questions; tapes stay in IndexedDB `zm-family` (wiped by «امسح كل حاجة», 0fab3d0). 56 tests pass on the shipped tree. Only the garden (Codex) is still closed.
- 2026-12-09: «البوستة» shipped (e2ac5e0): slow letters with a stamp you design; the whole letter travels only in the link's #fragment, validated field by field on arrival; arrives now, tomorrow 8 am or in a week. 48 tests pass on the shipped tree.
- 2026-12-09: «السطوح» shipped (58ddb77): rooftop at the real time with the real moon (positions checked against suncalc and astronomy-engine: moon within 0.07°), «اطلع بص» guide with compass and a dark screen that counts up to 10 «outside» minutes, a paper kite that ends after 2 minutes. Alley sound shipped (8f23842). Workshop time-of-day bug fixed.
- 2026-12-09: alley polish (68a99d3): places that are not open yet show a «قريّب» board and a closed shutter; open shops' signs light up at night; your own glazed pots from the workshop stand outside its door. `tests/alley.spec.js` checks broken saved data cannot break the hub.
- 2026-12-09: books (6354bbd), room (7e3fdce), café (546f363), workshop (5eb36df) shipped; each tested on the exact pushed tree (33 tests). `docs/REPORT.md` written.
- «كشك الجرايد» (2026-12-08, commit c2cc7da): a daily old-style newspaper whose news is the user's own memories; welcome letter on first visit; leaving a place returns you to its door.
- ADRs 0001–0007, `docs/BACKLOG.md`, `docs/COORDINATION.md`, Codex tasks 01–03 (commit 17f94bf).
- Phase 3 core (2026-12-08): `app/` shell, design tokens and components (paper, ticket buttons, stamps, iris curtain), core modules, place contract (`docs/ARCHITECTURE.md`), SW scoped to /app/, packs with a hold list (`tools/build_packs.py`, 118 items held), precache list, Playwright smoke tests (12 pass), `pr-check.yml`, AGENTS.md pointed at app/.
- Hub «الحارة» in 3D: street-level walk, real time of day (عصر/مغرب/ليل), ~35k triangles per pass on `high`, 2D fallback.
- Phase 2 → `docs/VISION.md`, `docs/BRANCHES.md` (concept «زمان»).
- Phase 2 diverge/converge → `docs/CONCEPTS.md` (5 concepts, scored; recommend سكة + ديوان share loop).
- Phase 1 audit → `docs/AUDIT.md` (15 ranked problems, evidence, labels, confidence, lens).

## Doing
- Z-23 «مكتبة زمان»: the owner asked for many more books. Claude subagents write retellings of public-domain classics in Egyptian Arabic (`tools/data/shelf/zNNN.json`, own words, 5–7 chapters each); `tools/build_packs.py` turns them into `app/packs/novel-zNNN.json`, and the book wall gets one shelf per kind (مغامرات، روايات عالمية، من تراثنا، حواديت، خيال علمي، ألغاز). Wave 1: z001–z016, two writers. Brief: scratchpad `writer-brief.md` (copied into the commit message of the shipping commit).

## Next
- Ship wave 1, then waves 2 and 3 (z017–z048), two writers at a time.
- Ask the owner about the engine fixes (Z-15), then Z-13/Z-19, then the real-phone check (Z-20).

## Blockers / decisions waiting on the owner
- Engine fixes that need approval (audit #5, #7, #14): Gutenberg mirror, no work files in git, Egypt life+50 check.

## Notes for a fresh session
- Usage limit: four parallel subagents with screenshot loops used the 5-hour limit in ~1.5 h. Run at most two at a time and cap screenshot rounds.
- Local checkout is on branch `claude/zaman-work` (WIP backups). Ship to main with the scratchpad `ship.sh` approach: build a commit on top of origin/main from chosen paths + a registry with only finished places live + a matching precache, run the tests on that exact export, then push.
- A local server on 127.0.0.1:4173 must be running for subagents' tests (restart it after a container restart).
- Repo clone: `/home/user/maktabti`. Bot commits to `main` every ~11 min: always `git pull --rebase` before push.
- Engine on 2026-12-08: 84/107 pieces in ~18h; hourly cron fired once between 04:14 and 19:53 UTC (see AUDIT #6).
- Network here cannot reach github.io, gutenberg.org or ai.google.dev; test the site locally with `python3 -m http.server`.
