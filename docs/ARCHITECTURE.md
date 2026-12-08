# ARCHITECTURE — «زمان»

The app lives in `app/` and is served by GitHub Pages at `/maktabti/app/`. It is static: plain ES modules, no
build step, no CDN, no server, no accounts. The old app at the repo root and the engine stay as they are.

## Map

```
app/
  index.html              shell: #stage (3D canvas), #view (current place), grain/vignette, iris curtain, import map
  manifest.webmanifest    PWA (scope ./)
  sw.js                   this app's own service worker, scope /maktabti/app/ (ADR 0002)
  precache.json           files cached for offline, built by tools/build_precache.py
  css/tokens.css          design tokens: palette, type, shape, motion (the only place colours are defined)
  css/base.css            shared components: paper, btn (ticket), stamp, tag, sheet, toast, place-head, soon, curtain
  css/<place>.css         one stylesheet per place, prefixed classes (.alley-*, .room-*, ...)
  js/app.js               boot: quality tier, fonts, router, SW
  js/core/
    util.js               $, esc, h(), ar() digits, dayKey (local), calendarDates (Gregorian/Hijri/Coptic),
                          timeOfDay, seeded RNG (mulberry32), shuffle, buzz
    store.js              localStorage under "zm:", store.ns(place)
    bus.js                tiny pub/sub between places
    memories.js           «وقت رجعلك» minutes, once-a-day marks, the album (no XP, no streaks: ADR 0005)
    packs.js              load('stories') → app/packs/stories.json; gzJson() for engine books in /books
    ui.js                 toast, sheet, css(path) loader, placeHead()
    three-kit.js          one shared WebGLRenderer; stage(), lights(), clay(), box(), batch(), label(), glow(), pick(), flyTo()
    router.js             #/<place>/<params…>, iris transition, mounts/unmounts places, frees the 3D stage
  js/branches/
    registry.js           the list of places (pure data; the smoke test imports it)
    soon.js               «المحل مقفول» for places not built yet
    <place>/index.js      one folder per place
  packs/                  content JSON built by tools/build_packs.py (held items listed in held.json)
  vendor/                 three r171 (+ RoundedBoxGeometry, BufferGeometryUtils), gsap 3.12.5
  fonts/                  Rakkas, Aref Ruqaa, Amiri, El Messiri (OFL-1.1, self-hosted)
  img/                    icons
tests/smoke.spec.js       Playwright: every place opens with no errors; flat mode; SW files
tools/                    build_packs.py, build_precache.py
.github/workflows/pr-check.yml   runs the smoke tests on pull requests (never touches engine workflows)
```

## The place (branch) contract

A place is a folder `app/js/branches/<id>/` with an `index.js` that default-exports:

```js
export default {
  async mount(el, ctx, params) {},   // build into el (#view). params = the hash parts after #/<id>/
  unmount() {},                      // remove listeners, timers, wake locks. The router clears el and the 3D stage.
  route(params) {},                  // optional: called instead of a remount when only params change
};
```

`ctx` gives:

| key | what |
|---|---|
| `id`, `entry`, `places` | this place's registry entry and the full list |
| `store` | `store.ns(id)`: `get(k, default)`, `set`, `del`, `update(k, fn, default)` |
| `bus` | `on(event, fn) → off`, `emit(event, data)` |
| `memories` | `addMinutes(min, kind)`, `week()`, `minutesOn()`, `markDay(what)`, `marked(what)`, `markCount(what)`, `remember({place,title,text})`, `album()` |
| `packs` | `load(name)`, `gzJson(url)`, `booksBase` |
| `ui` | `toast(text)`, `sheet(htmlOrNode, {label})`, `css('css/<id>.css')`, `placeHead(title, {tint})` |
| `kit` | the 3D kit: `stage()`, `lights(st, preset)`, `THREE`, `getQuality()` |
| `util` | the helpers in util.js |
| `go(path)`, `back()` | navigation (`go('')` is the alley) |
| `quality` | `'high' \| 'low' \| 'flat'`. With `'flat'` there is no WebGL: render a 2D version. |
| `reduced` | prefers-reduced-motion |

Rules for a place:

1. Touch only your own files: `app/js/branches/<id>/**`, `app/css/<id>.css`, `tests/<id>.spec.js`, and packs
   named `app/packs/<id>-*.json`. Registry status changes are made by the coordinator.
2. Load your stylesheet with `await ctx.ui.css('css/<id>.css')`; prefix every class with `<id>-`.
3. Colours, fonts, radii and motion come from `css/tokens.css` variables. Reuse `.paper`, `.btn`, `.stamp`, `.sheet`.
4. Arabic RTL, mobile first (390×844), touch targets ≥ 44px, `prefers-reduced-motion` respected.
5. If you use 3D, call `ctx.kit.stage()` once in mount; keep it under ~60k triangles and ~60 draw calls
   (use `st.batch()`); set `el.style.pointerEvents = 'none'` if the canvas needs touches, and give your overlay
   controls `pointer-events: auto`. Always provide the `'flat'` 2D path.
6. Personal data stays in `ctx.store`. No network calls except to this site's own files.
7. Quran and hadith never appear unless they come from a verified dataset (ADR 0004). No copyrighted text.
8. Mark the root of your UI with `data-<id>-root` for tests. Never log errors in normal use.

## Design system

The mood is Egypt in the fifties and sixties at maghrib: faded print colours on old paper, warm lamp light.

- Surfaces: `.paper` (cream, foxing spots, grain), `.paper.edge` (double rule, like an old certificate).
- Buttons: `.btn` is a printed ticket with a dashed inner rule; `.primary` mustard, `.dark` night, `.ghost`.
- Labels: `.stamp` (rubber stamp, rotated), `.tag`, `.hand` (Ruqaa handwriting), `.read` (Amiri for long text).
- Type roles: `--f-poster` Rakkas (cinema poster), `--f-hand` Aref Ruqaa, `--f-read` Amiri, `--f-ui` El Messiri.
- Places each own one accent: room rose, garden olive, café brick, books mustard, workshop teal, roof sky,
  post deep brick, family dusk.
- Grain and vignette overlays are global; the iris curtain (old cinema) runs between places.

## 3D art direction (ADR 0003)

Clay diorama at golden hour: matte `MeshStandardMaterial` (roughness ~0.9), rounded boxes, ACES tone mapping,
one shadow-casting sun plus a hemisphere light, CSS gradient sky behind a transparent canvas, fog matching the
horizon, additive glow points instead of post-processing bloom. Static pieces are merged with `st.batch()`.
Quality tiers: `high` (soft shadows, DPR ≤ 2, point lights), `low` (DPR 1.25), `flat` (no WebGL). A frame
governor drops `high` to `low` live if the phone cannot hold ~30fps.

## Data

- Packs: `tools/build_packs.py` turns the old `house/data/content.json` into `app/packs/*.json`. Every
  religious or sensitive item is held with a reason in `app/packs/held.json` (93 stories, 5 novels and 7 bios
  ship today; 118 items are held).
- Engine books: read live from `/maktabti/books/index.json` and `books/<id>/meta.json`, pieces are gzip
  (`packs.gzJson`).
- Personal: localStorage `zm:*` only. «امسح كل حاجة» calls `store.wipe()`.

## Offline

`sw.js` precaches the shell on install; after load the app posts `warm` and the SW caches every file in
`precache.json`. Pages are network-first (3 s timeout), everything else is stale-while-revalidate. Run
`python3 tools/build_precache.py` after adding files (CI checks it).

## Tests and CI

`npm test` runs Playwright against `python3 -m http.server`. `pr-check.yml` runs the same on every pull request
that touches `app/`, `tests/` or `tools/`.
