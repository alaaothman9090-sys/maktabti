# «مكتبة زمان» — retold classics

Each file here is one book: our own retelling, in Egyptian Arabic, of a public-domain classic or an anonymous folk
work. `tools/build_packs.py` turns each into `app/packs/novel-<id>.json` and lists it in `app/packs/novels.json`
with its `kind`; the book wall «سور الأزبكية» shows one shelf per kind. `tools/check_shelf.py` checks every file
(also in the PR check).

## Rules
- **Public domain in the US and in Egypt**: first published before 1930 **and** the author died before 1976
  (Egypt protects a work for the author's life + 50 years), or an anonymous folk or medieval work (`year`/`died`
  are `null`).
- **Our own words.** Retell the plot from the original; never copy or imitate an existing Arabic translation or
  abridgement. The book sheet says so: «حكاية بالعامية عن … محكية من جديد بقلم زمان».
- **No religious text**: no Quran, no hadith, no religious quotations or rulings (the same banned words as the
  packs). Everyday phrases like «الحمد لله» in dialogue are fine.
- Family-friendly; dated colonial or racist depictions are left out or reframed with respect. No politics of today.

## Format
```json
{"v":1,"id":"z001","t":"جزيرة الكنز","by":"روبرت لويس ستيفنسون","orig":"Treasure Island","year":1883,"died":1894,
 "kind":"مغامرات","blurb":"≤ 220 characters, no spoilers",
 "ch":[{"t":"chapter title","b":[["p","narration"],["d","«one line of dialogue»"],["v","a line of our own verse"]]}]}
```
- `kind`: one of مغامرات، روايات عالمية، حواديت، من تراثنا، خيال علمي، ألغاز.
- 5–7 chapters, each 2,300–4,300 characters; paragraphs up to 520 characters; Arabic-Indic digits in the text.
- `id` is `zNNN` and matches the file name.

## How they are written
Claude writer subagents, two at a time, from a fixed list of titles, warm café-storyteller narration for
teenagers and adults. The coordinator reads samples, runs the checker and the books tests, then ships.
