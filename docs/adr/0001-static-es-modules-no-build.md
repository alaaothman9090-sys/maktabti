# ADR 0001 — Static ES modules, no build step

- Status: accepted (2026-12-08)
- Context: one founder, AI builders working in parallel from a phone (Codex) and from Claude Code. GitHub Pages
  serves the repo as-is. A bundler adds a toolchain every builder must run correctly, and a deploy step.
- Decision: `app/` is plain HTML, CSS and ES modules. Libraries are vendored in `app/vendor/` and mapped with an
  import map (`three`, `three/addons/`). No npm packages at runtime, no CDN, no transpiling.
- Consequences: what is in git is what runs. Modules load lazily per place (the router imports a place only when
  it opens). `package.json` exists only for Playwright. Adding a framework or a build step needs a new ADR.
