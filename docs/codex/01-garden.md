# Codex task 01 — «الجنينة» (the garden), habits as clay pots that never die

> **Status: done by Claude Code on 2026-12-09 (commit 0c1a126); do not paste this task.** The owner asked to finish
> everything inside the session, so the coordinator took the Codex queue over.

**Branch:** `codex/garden` · **Open a PR from branch `codex/garden` into `main`.** Estimated size: 1.5–2 h.

## Context (read this, then `AGENTS.md` and `docs/ARCHITECTURE.md`)
«زمان» is a static Arabic web app in `app/` (served at `/maktabti/app/`): an old Egyptian alley in 3D where each
shop is a place. No build step, no CDN, plain ES modules; three.js r171 is vendored. Every place is a module:

```js
// app/js/branches/garden/index.js
export default {
  async mount(el, ctx, params) {},  // build into el (#view); params = hash parts after #/garden/
  unmount() {},                     // remove listeners/timers; the router frees the 3D stage itself
  route(params) {},                 // optional: in-place navigation
};
```

`ctx` gives: `store` (`get(k, default)`, `set`, `update`; namespaced to the place), `memories`
(`remember({place,title,text})`), `ui` (`css('css/garden.css')`, `toast(text)`, `sheet(html, {label})`),
`kit` (`stage()`, `lights(st, preset, {size, center})`, `THREE`), `util` (`esc`, `ar` Arabic digits, `dayKey()`
local date, `weekStart()`, `seeded(key)`, `timeOfDay()`), `quality` (`'high' | 'low' | 'flat'`), `reduced`.
The 3D stage `st` from `ctx.kit.stage()` has `scene`, `camera`, `canvas`, `onFrame(fn(dt, t))`,
`clay(color, {rough, flat, emissive})`, `box(w, h, d, radius)`, `mesh(geo, mat, {at, rot, scale, parent})`,
`batch()` (`add(geo, mat, {at, rot, scale})`, `flush()`), `blob(w, d, {at})` (soft contact shadow),
`glow(color, size, {at})`, `pick(x, y, key)` (finds `userData[key]`), `flyTo(pos, target, seconds)`, `tex(draw, w, h)`.
Look at `app/js/branches/alley/index.js` for the art style, batching, input and the overlay pattern.

## Files you may touch (only these)
- `app/js/branches/garden/**` (new)
- `app/css/garden.css` (new)
- `tests/garden.spec.js` (new)
- `app/js/branches/registry.js`: **only** change the garden line from `status: 'soon'` to `status: 'live'`
- `app/precache.json`: regenerate with `python3 tools/build_precache.py` (do not edit by hand)

## What to build
Purpose: habits without guilt. The user picks up to 3 small real-life habits (e.g. «اشرب مية», «امشي ربع ساعة»,
«اتصل بحد بتحبه», or their own text, max 40 chars). Each habit is a clay pot with a plant. When they do the habit in
real life, they water its pot and the plant grows. **Missing days never kills or shrinks a plant**: a plant that
was not watered for 2+ days just looks «مرتاحة» (leaves droop slightly, a small sleeping «ز ز ز» on paper).

Routes: `#/garden` (the garden), `#/garden/new` (choose a habit for an empty pot), `#/garden/pot/<0|1|2>`.

1. **Scene (3D, `ctx.quality !== 'flat'`):** a small courtyard garden in old Egypt at the real time of day
   (`ctx.kit.lights(st, ctx.util.timeOfDay())`): tiled floor, a low wall with a green iron gate, a jasmine bush,
   three terracotta pots on a wooden bench. Plants are made from clay shapes and grow in 6 stages:
   - pot 1 **فُل** (jasmine): leaves then small white flowers;
   - pot 2 **ريحان** (basil): a bushy green mound;
   - pot 3 **شجرة مانجا صغيرة**: a trunk, then a canopy, then a few small mangoes at the last stage.
   Growth stage = number of waterings mapped to stages (1, 3, 6, 10, 15, 21). Growth animates with GSAP
   (`window.gsap`) scaling from the soil. Keep it under ~60k triangles; batch static pieces. Camera framed for a
   portrait phone. The canvas sits under `#view`: set `el.style.pointerEvents = 'none'` and give overlay
   controls `pointer-events: auto` (as the alley does).
2. **Watering:** tap a pot (or its paper label) → a brass watering can appears; hold and tilt the phone
   (`deviceorientation`), or drag down on the screen, to pour (water drop particles, soil darkens). One watering
   per pot per day (`ctx.util.dayKey()`); a second try shows «سقيتها النهارده، تعالى بكرة». After watering:
   `ctx.ui.toast('…')` with a warm line, and every 5th watering call
   `ctx.memories.remember({ place: 'garden', title: 'الزرعة كبرت', text: '<habit text>' })`.
3. **Labels:** each pot has a paper tag (HTML overlay positioned under the pot, or a fixed list at the bottom)
   with the habit text in the handwriting font (`.hand`) and «اتسقت <N> مرة» (Arabic digits, a total, never a streak).
4. **Choose a habit:** a sheet with 6 suggested habits as ticket buttons (`.btn`) plus «اكتب عادة من عندك»
   (an input, 40 chars). A pot can be emptied with confirmation («فضّي الأصيص»).
5. **2D fallback (`ctx.quality === 'flat'`):** the same three pots as SVG on a painted wall with the same rules.
6. Store: `ctx.store.set('pots', [{habit, kind, waterings, last}])` where `kind` is `'jasmine' | 'basil' | 'mango'`.

## Style rules
- Egyptian Arabic (colloquial), RTL, mobile first 390×844, touch targets ≥ 44px, respect `prefers-reduced-motion`.
- Load your CSS with `await ctx.ui.css('css/garden.css')`; prefix every class with `garden-`; mark the root with
  `data-garden-root`. Colours and fonts only from `app/css/tokens.css` variables (`--place-garden` is your accent).
  Reuse `.paper`, `.btn`, `.btn.primary`, `.stamp`, `.hand`.
- Escape every dynamic string with `ctx.util.esc` before putting it in HTML.
- No new libraries, no network, no XP, no streaks.

## Acceptance criteria
- `#/garden` opens with no console errors at `?q=low` and `?q=flat`.
- Choosing a habit for a pot shows it on the pot label; watering once increases the count; watering again the same
  day is refused politely; after reload the data is still there.
- Plants visibly grow across stages (test by setting `localStorage['zm:garden:pots']` with high waterings).
- A pot not watered for 3 days shows the resting state, and is never removed or shrunk.
- `tests/garden.spec.js` covers the points above; `npm test` passes (it also runs `tests/smoke.spec.js`).

## How to check
```
npm ci && npx playwright install chromium
python3 tools/build_precache.py
npm test
python3 -m http.server 4173   # open http://127.0.0.1:4173/app/?q=low#/garden
```
If your environment cannot download the Playwright browser, run `for f in $(find app/js tests -name '*.js'); do node --check "$f"; done`
and say so in the PR; the PR check on GitHub runs the tests.

## Pull request
Open a PR from branch `codex/garden` into `main`. Title: «الجنينة: عادات في أصص فخار». In the description list the
files you touched and paste the test summary line.
