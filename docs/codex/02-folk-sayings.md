# Codex task 02 — Egyptian folk proverbs for the wall calendar (النتيجة)

> **Status: done by Claude Code on 2026-12-09 (commit 7b3a3ab); do not paste this task.** The owner asked to finish
> everything inside the session, so the coordinator took the Codex queue over.

**Branch:** `codex/folk-sayings` · **Open a PR from branch `codex/folk-sayings` into `main`.** Estimated size: 1–1.5 h.

## Context
«زمان» (`app/`) is an old-Egypt web app. In «أوضتي» (the room) the user tears one sheet a day off an old wall
calendar (نتيجة الحيطة); the back of the sheet shows one saying. Today the sayings come only from the morals of the
app's own stories. We want a second source: **traditional Egyptian folk proverbs (أمثال شعبية مصرية)**, which are
anonymous folk heritage, each with a short explanation written by you in Egyptian Arabic.
Read `AGENTS.md` first.

## Files you may touch (only these)
- `tools/data/folk_sayings.json` (new)
- `tools/check_folk_sayings.py` (new: a validator)

## What to deliver
`tools/data/folk_sayings.json`:
```json
{ "v": 1, "items": [ { "id": "f001", "text": "اللي ما يعرفش يقول عدس", "meaning": "…", "tags": ["ناس"] } ] }
```
- **150 items**, ids `f001`…`f150`, no duplicates (compare after removing diacritics and spaces).
- `text`: a well-known traditional Egyptian proverb, as people say it (colloquial spelling, ≤ 70 characters).
  Only proverbs you are confident are real and widely known in Egypt. If unsure, leave it out.
- `meaning`: your own explanation in simple Egyptian Arabic, warm and short (≤ 120 characters), saying when people
  use it. Do not copy explanations from websites or books.
- `tags`: 1–2 of: «ناس», «شغل», «فلوس», «صبر», «عيلة», «صحاب», «كلام», «أكل», «حظ», «حكمة».
- **Exclude**: anything that is a Quran verse or a hadith, or commonly attributed to the Prophet ﷺ (for example
  «النظافة من الإيمان»); religious rulings; proverbs that insult women, a group, a job, a place, a disability or a
  skin colour; vulgar words; anything political.

`tools/check_folk_sayings.py` (Python 3, standard library only) must check: valid JSON; 150 items; id format and
uniqueness; length limits; tags from the list; no duplicate texts after normalising (strip tashkeel, ـ, spaces);
no item contains «ﷺ», «قال تعالى», «رسول», «حديث», «﴿». It prints `OK 150` or the problems and exits 1.

## Acceptance criteria
- `python3 tools/check_folk_sayings.py` prints `OK 150`.
- A reviewer reading 20 random items finds them real, kind, and correctly explained.

## Pull request
Open a PR from branch `codex/folk-sayings` into `main`, title «أمثال شعبية للنتيجة». Paste the validator output.
(The coordinator will wire the file into `tools/build_packs.py` after merging.)
