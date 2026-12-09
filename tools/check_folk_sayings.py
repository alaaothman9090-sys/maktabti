#!/usr/bin/env python3
"""Validate tools/data/folk_sayings.json: 150 traditional Egyptian proverbs, each with our own short explanation.
Prints "OK 150" or the problems (and exits 1). Standard library only."""
import json
import re
import sys
from pathlib import Path

PATH = Path(__file__).resolve().parent / 'data' / 'folk_sayings.json'
TAGS = {'ناس', 'شغل', 'فلوس', 'صبر', 'عيلة', 'صحاب', 'كلام', 'أكل', 'حظ', 'حكمة'}
BANNED = ['ﷺ', 'قال تعالى', 'رسول', 'حديث', '﴿']
TASHKEEL = re.compile(r'[ؐ-ًؚ-ٰٟۖ-ۭـ]')


def norm(s):
    return re.sub(r'\s+', '', TASHKEEL.sub('', s))


def check(data):
    problems = []
    items = data.get('items') if isinstance(data, dict) else None
    if not isinstance(items, list):
        return ['top level must be {"v": 1, "items": [...]}']
    if data.get('v') != 1:
        problems.append('v must be 1')
    if len(items) != 150:
        problems.append(f'expected 150 items, found {len(items)}')
    ids, texts = set(), {}
    for i, it in enumerate(items):
        where = f'item {i + 1}'
        if not isinstance(it, dict):
            problems.append(f'{where}: not an object')
            continue
        iid, text, meaning, tags = it.get('id'), it.get('text'), it.get('meaning'), it.get('tags')
        if not isinstance(iid, str) or not re.fullmatch(r'f\d{3}', iid):
            problems.append(f'{where}: bad id {iid!r}')
        elif iid in ids:
            problems.append(f'{where}: duplicate id {iid}')
        ids.add(iid)
        if not isinstance(text, str) or not text.strip() or len(text) > 70:
            problems.append(f'{where}: text missing or longer than 70')
        if not isinstance(meaning, str) or not meaning.strip() or len(meaning) > 120:
            problems.append(f'{where}: meaning missing or longer than 120')
        if not isinstance(tags, list) or not 1 <= len(tags) <= 2 or any(t not in TAGS for t in tags):
            problems.append(f'{where}: tags must be 1-2 of {sorted(TAGS)}')
        for field in (text, meaning):
            if isinstance(field, str):
                for b in BANNED:
                    if b in field:
                        problems.append(f'{where}: contains «{b}»')
        if isinstance(text, str):
            k = norm(text)
            if k in texts:
                problems.append(f'{where}: same text as {texts[k]}')
            texts[k] = iid
    return problems


def main():
    try:
        data = json.loads(PATH.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError) as e:
        print(f'cannot read {PATH}: {e}')
        return 1
    problems = check(data)
    if problems:
        print('\n'.join(problems))
        return 1
    print(f'OK {len(data["items"])}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
