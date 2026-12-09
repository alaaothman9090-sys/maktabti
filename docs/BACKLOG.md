# BACKLOG — «زمان»

Each task is ≤ 2 hours, has one owner, an exclusive set of files, and acceptance criteria. Owners: **CC** = Claude
Code (coordinator or a subagent), **CX** = Codex (task file in `docs/codex/`, pasted by the owner from his phone),
**OW** = the owner (a decision or a manual check). Status lives in `docs/COORDINATION.md`.

| id | task | owner | files | acceptance |
|---|---|---|---|---|
| Z-01 | App shell, tokens, components, core modules, router, SW, packs, precache, tests, PR check | CC | `app/index.html`, `app/css/{tokens,base}.css`, `app/js/{app.js,core/**}`, `app/sw.js`, `tools/*`, `tests/smoke.spec.js`, `.github/workflows/pr-check.yml` | smoke tests pass; app loads offline after one visit |
| Z-02 | Hub «الحارة»: 3D street walk, time of day, tickets, 2D fallback | CC | `app/js/branches/alley/**`, `app/css/alley.css` | ≤ 40k triangles per pass; tap a sign opens the place; `?q=flat` shows every place |
| Z-03 | «سور الأزبكية»: procedural vintage covers, wall, reader, صندوق الدنيا | CC (subagent) | `app/js/branches/books/**`, `app/css/books.css`, `tests/books.spec.js` | read a novel chapter end to end; covers vary; box shows 3 stories a day |
| Z-04 | «أوضتي»: النتيجة, التليفزيون (9 cards → انتهى الإرسال), album, drawer | CC (subagent) | `app/js/branches/room/**`, `app/css/room.css`, `tests/room.spec.js` | calendar tears once a day; TV ends; album shows memories; drawer changes quality |
| Z-05 | «القهوة»: face-down tea game by clock + code, فزورة اللمّة | CC (subagent) | `app/js/branches/cafe/**`, `app/css/cafe.css`, `tests/cafe.spec.js` | two phones with one code start together; lifted phone pays; minutes recorded |
| Z-06 | «الورشة»: pottery wheel, slow vs fast drags, kiln, glaze, shelf | CC (subagent) | `app/js/branches/workshop/**`, `app/css/workshop.css`, `tests/workshop.spec.js` | flicks collapse clay; finished pot persists on the shelf; 3 lumps a day |
| Z-07 | «الجنينة»: 3 habit pots that never die | CX `docs/codex/01-garden.md` | `app/js/branches/garden/**`, `app/css/garden.css`, `tests/garden.spec.js` | see the task file · **done** (0c1a126) |
| Z-08 | 150 Egyptian folk proverbs with meanings | CX `docs/codex/02-folk-sayings.md` | `tools/data/folk_sayings.json`, `tools/check_folk_sayings.py` | validator prints OK 150 · **done** (7b3a3ab) |
| Z-09 | QR encoder with no library | CX `docs/codex/03-qr-encoder.md` | `app/js/lib/qr.js`, `tests/qr.spec.js` | jsQR decodes every test input · **done** (10f2e2d) |
| Z-10 | Wire folk proverbs into `sayings.json` | CC | `tools/build_packs.py`, `app/packs/sayings.json` | after Z-08; the calendar shows both kinds, labelled · **done** (7b3a3ab) |
| Z-11 | Café join by QR | CC | `app/js/branches/cafe/**` | after Z-09; scanning opens `#/cafe/tea/<code>` · **done** (10f2e2d) |
| Z-12 | Alley polish: ambient sound (Web Audio, off by default), pigeons land, signs light up for live places | CC | `app/js/branches/alley/**` | no frame drops on `low`; sound respects the drawer setting · **done** (68a99d3, 8f23842) |
| Z-13 | Release novels n1 and n8: replace the one quoted verse/hadith line each with neutral wording, or the exact text from a verified dataset | OW decides, then CC | `tools/build_packs.py` | the novels ship; held.json shrinks |
| Z-14 | Old root `sw.js` ignores `/app/` | OW approval, then CC | `sw.js` (old app) | the old worker never answers for `/maktabti/app/` · **done** (c84bcf3): it retires itself |
| Z-15 | Engine fixes (Gutenberg mirror, no work files in git, Egypt life+50 check, cron chain) | OW approval, then CC | `engine/**`, `.github/workflows/engine.yml` | see AUDIT #5–#7, #14 |
| Z-16 | «السطوح»: «اطلع بص» moon/sky guide | CC | `app/js/branches/roof/**` | done (58ddb77); compass untested on a real phone |
| Z-17 | «البوستة»: letter with a stamp you design, opened from a link | CC | `app/js/branches/post/**` | done (e2ac5e0); only the letter itself goes in the link (#fragment) |
| Z-18 | «بيت جدّو»: voice interview saved on the phone only | CC | `app/js/branches/family/**` | done (98919b5); real phone mic untested |
| Z-19 | «الزاوية»: prayer times on device + adhkar from a verified dataset with numbers and grades | OW picks the dataset, then CC | `app/js/branches/zawya/**`, `tools/` | only after a dataset is chosen (AUDIT #1, #15) |
| Z-20 | Manual check on a real mid-range Android phone (fps, heat, battery) | OW | — | alley stays smooth on `low` for 2 minutes |
| Z-22 | «كشك الجرايد»: daily newspaper from your memories, story of the day, proverb, classified ads linking places | CC | `app/js/branches/kiosk/**`, `app/css/kiosk.css` | one issue a day; news only from the device; links open places |
| Z-21 | Switch the live root to «زمان» (redirect `/maktabti/` → `/maktabti/app/`) | OW approval, then CC | `index.html` (old app) | only after the owner says yes · **done** (c84bcf3), old app at `classic.html` |
| Z-23 | «مكتبة زمان»: many retold public-domain classics in Egyptian Arabic, a shelf per kind | CC (writer subagents) | `tools/data/shelf/**`, `tools/build_packs.py`, `app/packs/novel*.json`, `app/js/branches/books/{data,wall}.js`, `app/css/books.css` | public domain only (published before 1930, author died before 1976, or folk); own words; no religious text; books spec passes |
