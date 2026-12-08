# بيت الحكمة: the contract every builder follows

بيت الحكمة is a free Arabic (Egyptian) self-development app, presented as a living, colourful 3D library.
You enter a grand hall with glowing shelves and six wings. Everything you read, learn and practise fills your
own shelf, grows your garden and raises your level. The name comes from the Abbasid House of Wisdom, which
translated the world's books into Arabic. Our engine does the same, into Egyptian Arabic.

It lives in `house/` and is served by GitHub Pages at `/maktabti/house/`. The old app at the repo root stays
untouched until the new one replaces it.

## Hard rules

1. **Your files only.** Each builder owns the files listed for it in `house/TASKS.md`. Never edit anyone
   else's file. If you need something from the shared core, write it in your own file, and say so in your report.
2. **No build step, no new network dependencies.** Plain ES modules. Libraries come only from `house/vendor/`
   (`three.module.min.js`, `gsap.min.js` and `Flip.min.js` as globals `window.gsap` and `window.Flip`). No CDNs:
   the app must work offline.
3. **Arabic first, RTL, mobile first.** Design for 390×844. Every text in Egyptian Arabic unless it is a source
   text. Touch targets of at least 44px. Respect `prefers-reduced-motion` (`ctx.reduced`).
4. **Vibrant, alive, but readable.** Deep night background (`--night`), one vivid accent per wing
   (`--wing-*`), glass cards, glows, springy motion. Long reading happens on paper (`--paper`), never on neon.
   Use only the variables in `css/tokens.css`.
5. **Performance.** 60fps on a mid-range Android phone. Cap the 3D pixel ratio at 1.5, pause rendering when the
   tab is hidden or the module unmounts, and always offer a 2D fallback.
6. **Content rules.** Quran verses and hadith come only from `data/content.json`, copied exactly, never written
   from memory. Mark weak narrations as weak. No copyrighted books, lyrics or characters. Original writing only.
7. **Privacy.** All personal progress stays on the device through `ctx.store`. No analytics, no accounts.
8. **No git.** Don't commit, push, or touch `.github/`, `engine/`, `books/`, or the root app.

## The module API

Every wing is one ES module whose default export is:

```js
export default {
  async mount(el, ctx, params) { /* render into el; params = hash parts after the route name */ },
  unmount() { /* stop animations, remove listeners, dispose 3D */ },
};
```

Load your own stylesheet once with `ctx.ui.css('css/<yours>.css')`.

`ctx` (from `js/core.js`) gives you:

| Name | What it does |
| --- | --- |
| `data()` | `Promise` of the content (see below), loaded once |
| `store.get(k, d)` / `store.set(k, v)` | private storage on this device (prefix `bh:`) |
| `bus.on(ev, fn)` / `bus.emit(ev, x)` | events: `xp`, `levelup`, `shelf`, `route` |
| `xp.add(n, reason)` | give points; `xp.total()`, `xp.level()`, `xp.forLevel(l)` |
| `shelf.add({id, title, kind, color})` | put a finished book on the user's shelf; `shelf.all()` |
| `books.index()` / `books.meta(id)` / `books.piece(id, k)` | world books converted by the engine |
| `ui.toast(msg)` / `ui.sheet(html)` / `ui.css(href)` | small UI helpers |
| `go('library')` | navigate (`location.hash = '#/library'`) |
| `gsap`, `reduced`, `WINGS`, `esc`, `AR`, `$`, `$$` | motion, settings, the wing list, helpers |

Points guide: finishing a story card 5, a chapter 15, a whole book 100, a dhikr set 10, a focus session 20,
a workshop mission 25.

## Routes

| Hash | Module | Notes |
| --- | --- | --- |
| `#/` | `hall3d.js` | the 3D grand hall, the home screen |
| `#/stories` | `stories.js` | the daily «طلّة» (7 cards, then it ends) and the nightly series |
| `#/library`, `#/book/<kind>/<id>` | `library.js` | shelves, search, book page |
| `#/read/<kind>/<id>/<n>` | `reader.js` | reading. kind = `novel`, `bio`, `story`, `open` |
| `#/soul` | `soul.js` | adhkar, daily wird, 99 names, tasbeeh |
| `#/workshop` | `workshop.js` | 7-day self-development quests |
| `#/focus` | `focus.js` | focus gym and the SOS button |
| `#/journey` | `journey.js` | level, shelf of trophies, habit garden, passport |
| `#/challenge/<code>` | `challenges.js` | a friend's challenge link |

## Content: `data/content.json`

- `feed[]`: 199 story cards `{id, cat, t, take, src, part, b, s, eg}`. `s` is the Fusha text and `eg` the Egyptian
  telling. Both are lists of blocks `[type, text]`, where type `p` is a paragraph, `d` dialogue, `h` heading,
  `q` quote and `?` a hidden answer. `take` is the moral.
- `novels[]`: `{id, t, blurb, kind, ch[]}`, and each chapter is `{id, t, sub, b[blocks], w}` (w = words).
- `bios[]`: `{id, t, sub, src, b[blocks], w}`.
- `duas[]`: `{id, cat, t, n (how many times), when, d (the text), e[], ref[], eg (meaning in Egyptian), fadl}`.
- `wird`: `{note, daily[{k, t, n, cat}], days[{day, theme, intro, ids[]}]}`.
- `asma`: `{note, ref, names[{n, m}]}` (the 99 names with Egyptian meanings).
- `lib[]`: curated shelves `{cat, note, books[{t, a, pdf, page}]}`. `all[]` is `[id, title, cats]` for 2,147
  Hindawi books (`https://www.hindawi.org/books/<id>/`).
- `dl[]`: downloadable PDFs `{t, f, n, mb}` (paths relative to the repo root).

World books converted by the engine: `../books/index.json` and `ctx.books.*` (pieces are gzip JSON
`{k, chapter, part, title, paragraphs[], orig}`).

## Testing

Serve the repo root: `python3 -m http.server <port> --directory /home/claude/maktabti`, then open
`http://localhost:<port>/house/index.html#/<route>` with Playwright and Chrome (`/usr/bin/google-chrome`,
`--no-sandbox`) at 390×844. Your module must show no console errors. Save screenshots to `house/shots/<route>-*.png`.
