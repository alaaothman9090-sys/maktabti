# PROGRESS — state file (read this first after any restart)

Brief: `docs/prompts/claude-code-reboot.md`. Coordination: `docs/COORDINATION.md` (from phase 4).

## Current phase
**2 — Reinvention.** Round 1 (`docs/CONCEPTS.md`) rejected by owner: «مش عايز مكتبة خالص، عايز تغيير جذري، 3D وأنيميشن وأفكار خارج الصندوق». Round 2 (`docs/CONCEPTS-2.md`) rejected too: «غيّر أكتر خالص، استخدم سكيلز وبلجنز». Round 3 → `docs/CONCEPTS-3.md` (critical-thinking skill + 4 parallel ideation agents, 32 ideas → 6 families → recommend «اقلب»: real-world games, phone as instrument). Building an interactive teaser, then asking the owner.

## Done
- Phase 2 diverge/converge → `docs/CONCEPTS.md` (5 concepts, scored; recommend سكة + ديوان share loop).
- Phase 1 audit → `docs/AUDIT.md` (15 ranked problems, evidence, labels, confidence, lens).

## Doing
- Interactive teaser of «اقلب» published (private to owner): https://claude.ai/artifact/ANJLtB8vFNwwPG74W59FhF (source kept in session scratchpad; uses cdnjs three r128 only because it is a claude.ai artifact, not the app). **Asked owner: نمشي بـ«اقلب»؟**

## Next
- `docs/VISION.md`, `docs/BRANCHES.md` after the owner picks.
- Phase 3 foundations.

## Blockers / decisions waiting on the owner
- Engine fixes that need approval (audit #5, #7, #14): Gutenberg mirror, no work files in git, Egypt life+50 check.
- Old root `sw.js` must stop serving stale files to new paths (audit #12): edit to old app needs approval.

## Notes for a fresh session
- Repo clone: `/home/user/maktabti`. Bot commits to `main` every ~11 min: always `git pull --rebase` before push.
- Engine on 2026-12-08: 84/107 pieces in ~18h; hourly cron fired once between 04:14 and 19:53 UTC (see AUDIT #6).
- Network here cannot reach github.io, gutenberg.org or ai.google.dev; test the site locally with `python3 -m http.server`.
