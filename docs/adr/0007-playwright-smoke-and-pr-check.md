# ADR 0007 — Playwright smoke tests and a separate PR check

- Status: accepted (2026-12-08)
- Context: the audit found no tests (audit #8) and many builders. Engine workflows must not be touched.
- Decision: `tests/smoke.spec.js` opens every place in the registry and fails on any console error; each place may
  add `tests/<id>.spec.js`. `.github/workflows/pr-check.yml` (new file) runs syntax checks, the precache check
  and Playwright on pull requests touching `app/`, `tests/` or `tools/`. Playwright is pinned to 1.63.0.
- Consequences: Codex PRs are checked before merge. Chromium uses SwiftShader in CI, so 3D runs slowly but runs.
