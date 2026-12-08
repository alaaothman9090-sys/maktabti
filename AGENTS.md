# Instructions for coding agents (Codex, Claude)

This repository holds three things:

- **The engine** (`engine/`, `.github/workflows/engine.yml`, `.github/workflows/catalog.yml`, `books/`, `state/`,
  `catalog/`). It runs on GitHub Actions and converts public-domain books to Egyptian Arabic. **Never edit these**
  unless your task says so. The bot commits to `books/` and `state/` all day, so expect new commits on `main`.
- **«زمان»** (`app/`), the new app: an old Egyptian alley in 3D where every shop is a place (room, garden, café,
  book wall, workshop...). Served at `/maktabti/app/`. This is where new work happens.
- The old apps (`index.html`, `open.html`, `house/`) stay as they are. Do not edit them.

## Before you write code

1. Read `docs/ARCHITECTURE.md` (the place contract, design system and rules).
2. Read your task file in `docs/codex/` (or your task in `docs/BACKLOG.md`). Edit **only the files it lists**.
   Other builders work on other files at the same time.

## Rules that matter most

- **No build step and no CDNs.** Plain ES modules; libraries only from `app/vendor/`.
- **Language and layout:** natural Egyptian Arabic, RTL, mobile first (390×844), touch targets ≥ 44px.
- **Reduced motion:** respect `prefers-reduced-motion`.
- **Colours and fonts:** only the CSS variables in `app/css/tokens.css`; reuse the components in `app/css/base.css`.
- **Religious text:** never write Quran or hadith, from memory or otherwise. They need a verified dataset first.
- **Originality:** no copyrighted text, lyrics, characters or real publishers' cover designs.
- **Privacy:** personal data stays on the device (`ctx.store`, `ctx.memories`). No analytics, no accounts.
- **Ethics:** no XP, levels, streak punishment or infinite feeds. Sessions end.

## How to check your work

```
npm ci && npx playwright install chromium   # once
python3 tools/build_precache.py             # after adding or removing files in app/
npm test                                    # smoke tests
python3 -m http.server 4173                 # then open http://127.0.0.1:4173/app/#/<your-place>
```

The page must load with no console errors, on a 390×844 viewport, also with `?q=flat` (no WebGL).

## Pull requests

Work on the branch your task names (`codex/<slug>`) and open a pull request into `main`. Describe what you built
and list the files you touched. The PR check must pass.
