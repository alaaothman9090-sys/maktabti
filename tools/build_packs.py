#!/usr/bin/env python3
"""Build the content packs of «زمان» (app/packs/*.json) from the old app's house/data/content.json.

Safety rules (docs/AUDIT.md #1, #15 and the brief): no Quran or hadith text unless it comes from a verified
dataset, copied exactly, with grades. The old content paraphrased both, so every religious item is HELD here
with its reason, and listed in app/packs/held.json for the owner to review. Run: python3 tools/build_packs.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'house' / 'data' / 'content.json'
OUT = ROOT / 'app' / 'packs'

# Categories of the old feed that become stories in «زمان» (the alley's café and the book stall).
STORY_CATS = {'نوادر وطرائف', 'فراسة وذكاء', 'ألغاز بوليسية', 'تجارة ومال', 'بلاغة وأدب', 'أمثال وأصولها', 'أدب وشعر', 'من تاريخنا'}
RELIGIOUS_CATS = {'قصص القرآن', 'مواقف الصحابة والسلف', 'زاد القلب', 'قصص من السنة النبوية'}
# Any of these inside an item means it quotes or retells Quran/hadith: hold it.
# Whole words only (an Arabic letter may not touch the match), so «مكسورة» does not match «سورة».
_W = r'(?<![\u0621-\u064A])(?:{})(?![\u0621-\u064A])'
RELIGIOUS = re.compile('ﷺ|﴿|' + _W.format('صلى الله عليه|رضي الله عنه|رضي الله عنها|قال تعالى|قال الله|رسول الله|النبي|البخاري|مسلم في|الترمذي|أبو داود|سنن|الحديث|حديث|آية|الآية|الآيات|سورة|مسند'))
HOLD_IDS = {
    'n7': 'سيرة مبنية على أحاديث مُعاد صياغتها بالعامية: محتاجة نصوص من مصدر موثّق.',
    'nasser': 'شخصية سياسية خلافية: محتاجة مراجعة صاحب المشروع قبل النشر.',
    'hitler': 'موضوع حساس: محتاج مراجعة صاحب المشروع قبل النشر.',
}


def text_of(blocks):
    return ' '.join(str(x) for b in blocks for x in b[1:] if isinstance(x, str))


def clean_blocks(blocks):
    """Keep only the block types the reader knows: p (paragraph), d (dialogue), h (heading), v (verse of poetry),
    li (list item), s (small note). 'ayah' blocks are never copied."""
    out = []
    for b in blocks:
        t = b[0]
        if t == 'ayah':
            return None
        if t in ('p', 'd', 'h', 'v', 'li', 's'):
            out.append([t] + [x for x in b[1:] if isinstance(x, (str, int))])
    return out


def main():
    d = json.loads(SRC.read_text(encoding='utf-8'))
    held = []

    def hold(kind, item_id, title, why):
        held.append({'kind': kind, 'id': item_id, 'title': title, 'why': why})

    stories = []
    for c in d['feed']:
        if c['cat'] in RELIGIOUS_CATS:
            hold('story', c['id'], c['t'], f'تصنيف ديني ({c["cat"]}): محتاج نصوص من مصدر موثّق.')
            continue
        if c['cat'] not in STORY_CATS:
            hold('story', c['id'], c['t'], f'تصنيف مش في القائمة: {c["cat"]}')
            continue
        blocks = clean_blocks(c['b'])
        body = text_of(c['b']) + ' ' + c.get('take', '')
        if blocks is None or RELIGIOUS.search(body):
            hold('story', c['id'], c['t'], 'فيها آية أو حديث أو إشارة دينية مُعاد صياغتها.')
            continue
        stories.append({'id': c['id'], 'cat': c['cat'], 't': c['t'], 'b': blocks, 'take': c.get('take', ''), 'src': c.get('src', '')})

    novels, novel_files = [], {}
    for n in d['novels']:
        if n['id'] in HOLD_IDS:
            hold('novel', n['id'], n['t'], HOLD_IDS[n['id']]); continue
        chapters = []
        bad = False
        for ch in n['ch']:
            blocks = clean_blocks(ch['b'])
            if blocks is None or RELIGIOUS.search(text_of(ch['b'])):
                bad = True; break
            chapters.append({'t': ch['t'], 'b': blocks})
        if bad:
            hold('novel', n['id'], n['t'], 'فيها آية أو حديث مُعاد صياغتها.'); continue
        novels.append({'id': n['id'], 't': n['t'], 'kind': n.get('kind', ''), 'blurb': n.get('blurb', ''), 'chapters': len(chapters)})
        novel_files[n['id']] = {'id': n['id'], 't': n['t'], 'kind': n.get('kind', ''), 'chapters': chapters}

    # «مكتبة زمان»: public-domain classics retold in Egyptian Arabic by the project (tools/data/shelf/*.json).
    # Same checks as everything else: known block types only, nothing that quotes or retells Quran/hadith.
    SHELF_KINDS = ('مغامرات', 'روايات عالمية', 'حواديت', 'من تراثنا', 'خيال علمي', 'ألغاز')
    for f in sorted((Path(__file__).resolve().parent / 'data' / 'shelf').glob('*.json')):
        n = json.loads(f.read_text(encoding='utf-8'))
        if n.get('v') != 1 or n.get('kind') not in SHELF_KINDS or not n.get('ch'):
            print(f'skip {f.name}: bad header', file=sys.stderr); continue
        chapters = [{'t': ch['t'], 'b': clean_blocks(ch['b'])} for ch in n['ch']]
        if any(c['b'] is None for c in chapters) or RELIGIOUS.search(n['t'] + ' ' + n.get('blurb', '') + ' ' + ' '.join(text_of(ch['b']) for ch in n['ch'])):
            hold('novel', n['id'], n['t'], 'فيها آية أو حديث أو إشارة دينية.'); continue
        novels.append({'id': n['id'], 't': n['t'], 'kind': n['kind'], 'shelf': n['kind'], 'by': n.get('by', ''), 'orig': n.get('orig', ''),
                       'year': n.get('year'), 'blurb': n.get('blurb', ''), 'chapters': len(chapters)})
        novel_files[n['id']] = {'id': n['id'], 't': n['t'], 'kind': n['kind'], 'chapters': chapters}

    bios = []
    for b in d['bios']:
        if b['id'] in HOLD_IDS:
            hold('bio', b['id'], b['t'], HOLD_IDS[b['id']]); continue
        blocks = clean_blocks(b['b'])
        if blocks is None or RELIGIOUS.search(text_of(b['b']) + b.get('src', '')):
            hold('bio', b['id'], b['t'], 'مصادرها أو نصها فيها أحاديث مُعاد صياغتها.'); continue
        bios.append({'id': b['id'], 't': b['t'], 'sub': b.get('sub', ''), 'src': b.get('src', ''), 'b': blocks})

    library = [{'cat': c['cat'], 'note': c.get('note', ''), 'books': [{'t': x['t'], 'a': x.get('a', ''), 'page': x.get('page', '')} for x in c['books']]} for c in d['lib']]

    # Lines for the wall calendar (النتيجة): the moral of each kept story, written by the project itself.
    sayings = [{'text': s['take'], 'from': s['t']} for s in stories if s['take'] and len(s['take']) < 140]
    # ...and traditional Egyptian folk proverbs with our own short explanation (tools/data/folk_sayings.json,
    # checked by tools/check_folk_sayings.py).
    folk = Path(__file__).resolve().parent / 'data' / 'folk_sayings.json'
    if folk.exists():
        for f in json.loads(folk.read_text(encoding='utf-8'))['items']:
            sayings.append({'text': f['text'], 'meaning': f['meaning'], 'kind': 'folk', 'id': f['id']})

    OUT.mkdir(parents=True, exist_ok=True)
    def write(name, obj):
        (OUT / f'{name}.json').write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    write('stories', {'v': 1, 'items': stories})
    write('novels', {'v': 1, 'items': novels})
    for nid, obj in novel_files.items():
        write(f'novel-{nid}', obj)
    write('bios', {'v': 1, 'items': bios})
    write('library', {'v': 1, 'cats': library})
    write('sayings', {'v': 1, 'items': sayings})
    write('held', {'v': 1, 'note': 'عناصر متشالة من «زمان» لحد ما تتراجع. شوف tools/build_packs.py.', 'items': held})
    print(f'stories {len(stories)}, novels {len(novels)}, bios {len(bios)}, library cats {len(library)}, sayings {len(sayings)}, held {len(held)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
