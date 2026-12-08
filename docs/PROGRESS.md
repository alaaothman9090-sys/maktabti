# PROGRESS — state file (read this first after any restart)

Brief: `docs/prompts/claude-code-reboot.md`. Coordination: `docs/COORDINATION.md` (from phase 4).

## Current phase
**2 — Reinvention.** Waiting for nothing yet; owner decision needed at the end of this phase.

## Done
- Phase 1 audit → `docs/AUDIT.md` (15 ranked problems, evidence, labels, confidence, lens).

## Doing
- Phase 2: diverge (≥4 concepts) → score table → recommend → ask owner to pick.

## Next
- `docs/VISION.md`, `docs/BRANCHES.md` after the owner picks.
- Phase 3 foundations.

## Blockers / decisions waiting on the owner
- Engine fixes that need approval (audit #5, #7, #14): Gutenberg mirror, no work files in git, Egypt life+50 check.
- Old root `sw.js` must stop serving stale files to new paths (audit #12): edit to old app needs approval.

## Notes for a fresh session
- Repo clone: `/home/user/maktabti`. Bot commits to `main` every ~11 min: always `git pull --rebase` before push.
- Network here cannot reach github.io, gutenberg.org or ai.google.dev; test the site locally with `python3 -m http.server`.
