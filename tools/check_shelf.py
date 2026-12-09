#!/usr/bin/env python3
"""Validate tools/data/shelf/*.json: «مكتبة زمان», our own Egyptian-Arabic retellings of public-domain classics.
Prints one line per book and "OK <n>" at the end, or the problems (and exits 1). Standard library only.
The rules are the ones in tools/data/shelf/README.md."""
import json
import re
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent / 'data' / 'shelf'
KINDS = {'مغامرات', 'روايات عالمية', 'حواديت', 'من تراثنا', 'خيال علمي', 'ألغاز'}
# public domain in the US and in Egypt (life + 50): published before 1930 and the author died before 1976
LAST_YEAR, LAST_DEATH = 1929, 1975
BAD = re.compile(r'(?<![ء-ي])(?:صلى الله عليه|رضي الله عنه|قال تعالى|قال الله|رسول الله|النبي|البخاري|مسلم في|الترمذي|'
                 r'أبو داود|سنن|الحديث|حديث|آية|الآية|الآيات|سورة|مسند)(?![ء-ي])|ﷺ|﴿')
LATIN_DIGITS = re.compile(r'[0-9]')


def check_book(path, d):
    p = []
    if not isinstance(d, dict):
        return ['not an object']
    if d.get('v') != 1:
        p.append('v must be 1')
    if d.get('id') != path.stem or not re.fullmatch(r'z\d{3}', path.stem):
        p.append(f'id must be zNNN and match the file name, got {d.get("id")!r}')
    for k in ('t', 'by', 'orig', 'blurb'):
        if not isinstance(d.get(k), str) or not d[k].strip():
            p.append(f'{k} missing')
    if d.get('kind') not in KINDS:
        p.append(f'kind must be one of {sorted(KINDS)}')
    if isinstance(d.get('blurb'), str) and len(d['blurb']) > 220:
        p.append(f'blurb {len(d["blurb"])} chars (max 220)')
    year, died = d.get('year'), d.get('died')
    if year is not None and (not isinstance(year, int) or year > LAST_YEAR):
        p.append(f'year {year!r}: must be a year before {LAST_YEAR + 1}, or null for folk and medieval works')
    if died is not None and (not isinstance(died, int) or died > LAST_DEATH):
        p.append(f'died {died!r}: the author must have died before {LAST_DEATH + 1}')
    ch = d.get('ch')
    if not isinstance(ch, list) or not 5 <= len(ch) <= 7:
        p.append(f'needs 5-7 chapters, has {len(ch) if isinstance(ch, list) else 0}')
        ch = ch if isinstance(ch, list) else []
    for i, c in enumerate(ch, 1):
        blocks = c.get('b') if isinstance(c, dict) else None
        if not isinstance(c, dict) or not isinstance(c.get('t'), str) or not c['t'].strip() or not isinstance(blocks, list):
            p.append(f'chapter {i}: needs a title and blocks')
            continue
        if any(not isinstance(b, list) or len(b) != 2 or b[0] not in ('p', 'd', 'v') or not isinstance(b[1], str)
               or not b[1].strip() for b in blocks):
            p.append(f'chapter {i}: every block is ["p"|"d"|"v", "text"]')
            continue
        n = sum(len(b[1]) for b in blocks)
        if not 2300 <= n <= 4300:
            p.append(f'chapter {i}: {n} characters (2,300-4,300)')
        if any(len(b[1]) > 520 for b in blocks):
            p.append(f'chapter {i}: a paragraph is longer than 520 characters')
    text = json.dumps(d, ensure_ascii=False)
    m = BAD.search(text)
    if m:
        p.append(f'religious wording «{m.group(0)}» (not allowed in retellings)')
    body = json.dumps(d.get('ch', []), ensure_ascii=False)
    if LATIN_DIGITS.search(body):
        p.append('use Arabic-Indic digits in the text')
    return p


def main():
    files = sorted(DIR.glob('*.json'))
    bad = 0
    titles = {}
    for f in files:
        try:
            d = json.loads(f.read_text(encoding='utf-8'))
        except ValueError as e:
            print(f'{f.name}: not valid JSON ({e})')
            bad += 1
            continue
        p = check_book(f, d)
        t = d.get('t') if isinstance(d, dict) else None
        if t in titles:
            p.append(f'same title as {titles[t]}')
        titles[t] = f.name
        if p:
            bad += 1
            print(f'{f.name}: ' + '; '.join(p))
    if bad:
        print(f'{bad} of {len(files)} books have problems')
        sys.exit(1)
    print(f'OK {len(files)}')


if __name__ == '__main__':
    main()
