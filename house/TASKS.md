# بيت الحكمة: who builds what

Read `house/CONTRACT.md` first. Each builder owns only the files listed for it.

The feel we want: a vibrant youth app (think Duolingo energy, Spotify colour) set inside a magical library.
That means wooden shelves glowing at night, books that tilt, open and fly, warm lamps, floating dust of light,
springy motion, and small celebrations. It should be fun to open, and it should always end the session
gracefully, never trap the user.

## Claude A: the shell, the welcome, and قاعة الحكايات

Files: `index.html`, `css/app.css`, `js/shell.js`, `js/core.js` (additions only; never rename or remove
anything), `js/stories.js`, `css/stories.css`, `sw.js`, `manifest.webmanifest`, `img/*` (shell assets).

- **Shell.** A floating, rounded bottom bar with 5 items: الصالة (hall), حكايات, المكتبة, الروح, رحلتي. Each has
  its own SVG icon and wing colour, an active pill that slides with Flip/GSAP, and a level badge. The
  workshop and focus wings are reached from the hall and from رحلتي.
- **Page transitions.** A short, springy fade-and-lift between routes (skip when `reduced`).
- **Celebrations.** Listen to `bus` `xp` (a floating «+١٥» chip) and `levelup` (a full-screen burst of
  confetti made of tiny books, then «مستوى جديد!»).
- **First visit.** A 3-screen welcome with motion graphics (animated SVG: a door opening onto light, shelves
  rising, a book flying into your hands). It asks for a name and promises privacy: everything stays on this phone.
- **قاعة الحكايات (`#/stories`).**
  - The daily «طلّة»: 7 story cards from `feed`, chosen by the date so everyone gets the same set on the same
    day. Cards are full-screen and swipe up, with Egyptian (`eg`) by default and a «النص الأصلي» toggle for `s`.
    Each ends with its moral and +5 XP.
  - After card 7 a closing screen says «خلّصت طلّة النهارده» with a calm animation, the next unlocks tomorrow, and
    a button «كمّل رواية» goes to the library.
  - A «حلقة الليلة» card: the next chapter of the current novel (`novels`), which opens `#/read/novel/<id>/<n>`.
- **Offline.** `sw.js` precaches the shell, vendor, CSS, JS and `data/content.json`, and goes network-first for
  `../books/`. Register it from `shell.js`. `manifest.webmanifest` uses the name «بيت الحكمة» and colour `#17103a`.

## Claude B: الصالة الكبرى (the 3D hall, the home screen)

Files: `js/hall3d.js`, `css/hall.css`, `img/hall-*` (if needed).

- **The scene.** A Three.js grand hall: a circular library at night. Tall wooden shelves curve around you,
  full of colourful books (instanced meshes), warm lamps, a glowing dome, and drifting light dust.
- **Six arches.** One per wing, each glowing in its wing colour with its Arabic name on a floating label
  (an HTML overlay positioned from 3D, so the Arabic shapes correctly).
- **Movement.** The camera slowly breathes. A swipe rotates the hall. Tapping an arch makes the camera fly
  into it with GSAP, then calls `ctx.go(route)`.
- **«رفّي».** A shelf in the centre shows the user's finished books from `ctx.shelf.all()`. Each is a 3D book
  with its title on the spine (canvas texture). Pulse it when `bus` emits `shelf`.
- **Top bar.** A greeting by time of day with the user's name (`store.get('name')`), the level and XP ring,
  and «نكمّل؟», which resumes the last thing read (`store.get('lastRead')`, a hash written by the reader).
- **Fallback.** Without WebGL, with `reduced`, or when `navigator.deviceMemory <= 2`, show a rich 2D hall
  instead: CSS 3D shelves and six big glowing doors, built with the same feeling.
- **Budget.** Under 60k triangles, pixel ratio up to 1.5, no shadows (use baked glow), dispose everything in
  `unmount`, and stop the loop when hidden.

## Claude C: المكتبة الكبرى and the reader

Files: `js/library.js`, `js/reader.js`, `css/library.css`, `css/reader.css`.

- **`#/library`.** Shelves you scroll sideways (CSS 3D: books standing, tilting toward the finger, coloured
  spines with Arabic titles). The shelves are:
  - روايات (`novels`)
  - سير العظماء (`bios`)
  - كتب العالم بالعامية (`ctx.books.index()`, showing the percent converted)
  - رفوف هنداوي (`lib`)
  - search across all of them, including `all`
- **Book page `#/book/<kind>/<id>`.** A 3D book cover that rotates in, its blurb, chapters, and «ابدأ» or
  «كمّل». Hindawi books link out (`page`) and also offer the PDF.
- **Reader `#/read/<kind>/<id>/<n>`.**
  - **Look:** paper surface, Naskh font, a page-turn by swipe (CSS 3D curl) or by scrolling, font size,
    and a night-paper mode.
  - **Progress:** save the position to `store` (`lastRead` = current hash), +15 XP per chapter. When a book
    is finished: +100 XP, `ctx.shelf.add(...)`, and a book-flies-to-shelf animation.
  - **Kinds:** novels and bios render blocks (`p` paragraph, `d` dialogue, `h` heading, `q` quote). Kind
    `open` renders engine books with `books.meta` and `books.piece`, including partly converted chapters
    (say what's still being converted). Kind `story` reads a single feed card in full.

## Claude D: ركن الروح، صالة التركيز، رحلتي

Files: `js/soul.js`, `js/focus.js`, `js/journey.js`, `css/soul.css`, `css/focus.css`, `css/journey.css`.

- **ركن الروح (`#/soul`).**
  - **Morning and evening adhkar** from `duas` (category «أذكار الصباح والمساء»). Use a big tap counter
    with a ripple, `navigator.vibrate(8)` when available, the count `n`, the meaning `eg`, and the
    `ref`. Finishing a set gives +10.
  - **Today's wird** from `wird.days` (weekday) and `wird.daily`.
  - **The 99 names** as cards that flip to show their meaning.
  - **A tasbeeh** with a bead-ring animation.
  - Texts are shown exactly as in the data.
- **صالة التركيز (`#/focus`).**
  - **Focus gym:** levels of 5, 10, 20 and 45 minutes. A breathing orb animates while the timer runs.
    Leaving the page pauses it and says so kindly. A finished session gives +20 and unlocks the next level.
  - **«زرار الطوارئ»:** when you want to scroll, it shows a 90-second story (a short feed card) and a
    question: «كنت هتعمل إيه بالنص ساعة دي؟».
- **رحلتي (`#/journey`).**
  - **Level and XP:** an animated ring, and the last points earned (`xplog`).
  - **Trophy shelf:** finished books and badges as small 3D-looking objects (CSS).
  - **Habit garden:** an SVG garden where one plant grows for each active day (`activeDays`), with no
    punishment for missed days; a missed day just shows a resting plant.
  - **Reader's passport:** stamps per kind of book read.
  - **Settings:** name, privacy promise, backup code (JSON of all `bh:` keys, base64), and restore.

## Codex 1: ورشة الإنسان (run it from the Codex app)

Files: `js/workshop.js`, `css/workshop.css`, `data/quests.json`.

- **Quests.** Write 8 original 7-day quests, in simple Egyptian Arabic, all original writing:
  1. الثقة بالنفس
  2. التركيز
  3. الفلوس والادخار
  4. الكلام والتواصل
  5. إدارة الوقت
  6. الانضباط
  7. التعلّم السريع
  8. العلاقات الطيبة
- **Each day:** a short story scene of 150 to 250 words, one small real-life mission, and one
  reflection question.
- **The page:** a board of glowing quest cards in the violet wing colour, a day-by-day path, and a «خلّصت
  المهمة» button worth +25 XP. Finishing a quest shows a medal animation and puts a medal on the shelf with
  `ctx.shelf.add({kind:'medal', ...})`.

## Codex 2: تحدّي الصحاب

Files: `js/challenges.js`, `css/challenges.css`.

- **Make a challenge.** Pick a story card from `feed`, write a question with 3 answers, and get a link
  `#/challenge/<code>`. The code is base64url JSON of `{card id, question, answers, right index, name}`, so
  no server is needed. Share it with the Web Share API, or by copying.
- **Open a challenge.** Read the card, answer, and get a celebration or a gentle «قربت!», then +5 XP. Then
  «اعمل تحدّي لصاحبك».
