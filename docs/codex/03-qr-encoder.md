# Codex task 03 — A tiny QR code encoder (no library) for joining café games

> **Status: done by Claude Code on 2026-12-09 (commit 10f2e2d); do not paste this task.** The owner asked to finish
> everything inside the session, so the coordinator took the Codex queue over.

**Branch:** `codex/qr` · **Open a PR from branch `codex/qr` into `main`.** Estimated size: 1.5–2 h.

## Context
«زمان» (`app/`) is a static web app with no build step and no CDNs (read `AGENTS.md` and `docs/ARCHITECTURE.md`).
In «القهوة» friends join a game by typing a 4-digit code. A QR code shown on the host phone would be faster, but we
cannot load a library from a CDN. Write a small, dependency-free QR encoder as an ES module.

## Files you may touch (only these)
- `app/js/lib/qr.js` (new)
- `tests/qr.spec.js` (new)
- `package.json` and `package-lock.json`: you may add **one devDependency**, `jsqr`, used only by the test
- `app/precache.json`: regenerate with `python3 tools/build_precache.py`

## What to build
`app/js/lib/qr.js` exports:
```js
export function qrMatrix(text, { ecc = 'M' } = {}) // → { size, modules: boolean[][] }
export function qrSvg(text, { ecc = 'M', px = 256, fg = '#38281b', bg = '#f3e7cd', margin = 4 } = {}) // → SVG string
```
- Byte mode (UTF-8), versions 1–10, error correction L/M/Q/H, all 8 masks with the standard penalty rules,
  format and version information, finder/alignment/timing patterns. Throw a clear Error if the text is too long.
- The SVG uses one `<path>` (no rect per module), `shape-rendering="crispEdges"`, a `viewBox`, and `role="img"`
  with an Arabic `aria-label` «كود للانضمام».
- Under ~350 lines, readable, with short comments for each step. No dependencies at runtime.

## Test
`tests/qr.spec.js` (Playwright, `import { test, expect } from '@playwright/test'`): in a page at `./`
(the app), import `/app/js/lib/qr.js`, render `qrSvg` for several inputs (short ASCII, a URL like
`https://example.github.io/maktabti/app/#/cafe/tea/4821`, Arabic text «زمان», a 120-character string) into an
`<img>` on a canvas, read the pixels, decode them with `jsqr` (load it in Node from the test file and pass the
pixel data, or inject its UMD build into the page), and assert the decoded text equals the input for every ECC level.

## Acceptance criteria
- `npm test` passes (including the existing smoke tests).
- Generated codes scan with a normal phone camera (say in the PR if you could not check this).

## Pull request
Open a PR from branch `codex/qr` into `main`, title «كود QR من غير مكتبات». List the files and paste the test summary.
