# Instructions for coding agents (Codex, Claude)

This repository holds two things:

- **The engine** (`engine/`, `.github/workflows/`, `books/`, `state/`, `catalog/`). It runs on GitHub Actions
  every hour and converts public-domain books to Egyptian Arabic. **Never edit these** unless your task says so.
  The bot commits to `books/` and `state/` all day, so expect frequent new commits on `main`.
- **بيت الحكمة** (`house/`), the new app being built now: a free, vibrant self-development app presented as a
  living 3D library, in Egyptian Arabic. The old app at the repo root (`index.html`, `open.html`) stays as it is.

## Before you write code

1. Read `house/CONTRACT.md`, which covers the rules, the module API, the routes and the data format.
2. Read `house/TASKS.md` and find your task. You may edit **only the files listed for your task**. Other builders
   are working on the other files at the same time.

## Rules that matter most

- **No build step and no CDNs.** Use plain ES modules, with libraries only from `house/vendor/`.
- **Language and layout:** natural Egyptian Arabic, RTL, mobile first (390×844), touch targets of at least 44px.
- **Reduced motion:** respect `prefers-reduced-motion`.
- **Colours:** use the CSS variables in `house/css/tokens.css`.
- **Religious text:** Quran and hadith come only from `house/data/content.json`, exactly as written.
  Never write them from memory.
- **Originality:** no copyrighted text. Write original content only.
- **Privacy:** personal progress stays on the device (`ctx.store`). No analytics, no accounts.

## How to check your work

```
python3 -m http.server 8000
# open http://localhost:8000/house/index.html#/<your-route>
```

The page must load with no console errors. A missing module from another builder shows a «بيتبني دلوقتي»
placeholder, which is fine.

## Pull requests

Work on a branch named `codex/<task>` (for example `codex/workshop`) and open a pull request into `main`.
Describe what you built in Arabic or English, and list the files you touched.
