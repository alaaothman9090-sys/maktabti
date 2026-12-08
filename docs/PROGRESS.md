# PROGRESS — state file (read this first after any restart)

Brief: `docs/prompts/claude-code-reboot.md`. Coordination: `docs/COORDINATION.md` (from phase 4).

## Current phase
**3 — Foundations, then 4 — Build.** The owner chose round 3's direction and asked for more: «الأوضة والجنينة والحارة كانوا حلوين، عايز ألوان مود زمان، وكتب بأغلفة زمان، والـ3D كان وحش». The concept became **«زمان»** (`docs/VISION.md`, `docs/BRANCHES.md`): an old Cairo alley in 3D where each shop is a place.

## Done
- Phase 3 core (2026-12-08): `app/` shell, design tokens and components (paper, ticket buttons, stamps, iris curtain), core modules, place contract (`docs/ARCHITECTURE.md`), SW scoped to /app/, packs with a hold list (`tools/build_packs.py`, 118 items held), precache list, Playwright smoke tests (12 pass), `pr-check.yml`, AGENTS.md pointed at app/.
- Hub «الحارة» in 3D: street-level walk, real time of day (عصر/مغرب/ليل), ~35k triangles per pass on `high`, 2D fallback.
- Phase 2 → `docs/VISION.md`, `docs/BRANCHES.md` (concept «زمان»).
- Phase 2 diverge/converge → `docs/CONCEPTS.md` (5 concepts, scored; recommend سكة + ديوان share loop).
- Phase 1 audit → `docs/AUDIT.md` (15 ranked problems, evidence, labels, confidence, lens).

## Doing
- ADRs, BACKLOG, COORDINATION; then branch subagents (books, room, café, workshop) and the first Codex task (garden).

## Next
- Publish at `/maktabti/app/` (it is live as soon as main has it; the old root is untouched). Final report.

## Blockers / decisions waiting on the owner
- Engine fixes that need approval (audit #5, #7, #14): Gutenberg mirror, no work files in git, Egypt life+50 check.
- Old root `sw.js` must stop serving stale files to new paths (audit #12): edit to old app needs approval.

## Notes for a fresh session
- Repo clone: `/home/user/maktabti`. Bot commits to `main` every ~11 min: always `git pull --rebase` before push.
- Engine on 2026-12-08: 84/107 pieces in ~18h; hourly cron fired once between 04:14 and 19:53 UTC (see AUDIT #6).
- Network here cannot reach github.io, gutenberg.org or ai.google.dev; test the site locally with `python3 -m http.server`.
