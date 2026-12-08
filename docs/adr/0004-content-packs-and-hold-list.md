# ADR 0004 — Content packs with an explicit hold list

- Status: accepted (2026-12-08)
- Context: the old content paraphrased Quran verses in colloquial Arabic and cited hadith without numbers or
  grades (audit #1, #15). Some bios are politically sensitive. Publishing those again would repeat the problem.
- Decision: `tools/build_packs.py` builds `app/packs/*.json` from `house/data/content.json`. Religious
  categories, any item with verse blocks, and any text that quotes Quran/hadith (whole-word filter) are held,
  with the reason, in `app/packs/held.json`; `nasser` and `hitler` bios wait for the owner. Quran and hadith
  return only from a verified dataset, copied exactly, with references and grades (a later «الزاوية» place).
- Consequences: today 93 stories, 5 novels and 7 bios ship and 118 items are held. Two novels (n1, n8) are held
  only for one quoted line each; a small fix can release them (backlog).
