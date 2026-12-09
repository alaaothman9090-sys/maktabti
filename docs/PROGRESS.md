# PROGRESS — state file (read this first after any restart)

Brief: `docs/prompts/claude-code-reboot.md`. Coordination: `docs/COORDINATION.md` (from phase 4).

## Current phase
**4 — Build.** Concept «زمان» (`docs/VISION.md`, `docs/BRANCHES.md`): an old Cairo alley in 3D where each shop is a place. Foundations are done and live at `/maktabti/app/`.

## Done
- «كشك الجرايد» (2026-12-08, commit c2cc7da): a daily old-style newspaper whose news is the user's own memories; welcome letter on first visit; leaving a place returns you to its door.
- ADRs 0001–0007, `docs/BACKLOG.md`, `docs/COORDINATION.md`, Codex tasks 01–03 (commit 17f94bf).
- Phase 3 core (2026-12-08): `app/` shell, design tokens and components (paper, ticket buttons, stamps, iris curtain), core modules, place contract (`docs/ARCHITECTURE.md`), SW scoped to /app/, packs with a hold list (`tools/build_packs.py`, 118 items held), precache list, Playwright smoke tests (12 pass), `pr-check.yml`, AGENTS.md pointed at app/.
- Hub «الحارة» in 3D: street-level walk, real time of day (عصر/مغرب/ليل), ~35k triangles per pass on `high`, 2D fallback.
- Phase 2 → `docs/VISION.md`, `docs/BRANCHES.md` (concept «زمان»).
- Phase 2 diverge/converge → `docs/CONCEPTS.md` (5 concepts, scored; recommend سكة + ديوان share loop).
- Phase 1 audit → `docs/AUDIT.md` (15 ranked problems, evidence, labels, confidence, lens).

## Doing
- Subagents books and room resumed 2026-12-09 00:41 UTC after all four hit the 5-hour usage limit (their partial files are on disk, uncommitted; a snapshot is on branch `claude/zaman-wip`). Café and workshop resume after those two finish, to avoid hitting the limit again.
- Waiting for the owner to paste `docs/codex/01-garden.md` into Codex.

## Next
- Publish at `/maktabti/app/` (it is live as soon as main has it; the old root is untouched). Final report.

## Blockers / decisions waiting on the owner
- Engine fixes that need approval (audit #5, #7, #14): Gutenberg mirror, no work files in git, Egypt life+50 check.
- Old root `sw.js` must stop serving stale files to new paths (audit #12): edit to old app needs approval.

## Notes for a fresh session
- Usage limit: four parallel Opus subagents with screenshot loops used the 5-hour limit in ~1.5 h. Run at most two at a time and cap screenshot rounds.
- A local server on 127.0.0.1:4173 must be running for subagents' tests (restart it after a container restart).
- Repo clone: `/home/user/maktabti`. Bot commits to `main` every ~11 min: always `git pull --rebase` before push.
- Engine on 2026-12-08: 84/107 pieces in ~18h; hourly cron fired once between 04:14 and 19:53 UTC (see AUDIT #6).
- Network here cannot reach github.io, gutenberg.org or ai.google.dev; test the site locally with `python3 -m http.server`.
