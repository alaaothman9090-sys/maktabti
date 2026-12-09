#!/usr/bin/env python3
"""Write app/precache.json: every file the app needs offline (the service worker caches them on 'warm').
Run after adding or removing files under app/. `--check` exits 1 if the file is out of date (used by CI)."""
import json, sys, hashlib
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / 'app'
SKIP_NAMES = {'precache.json', 'sw.js', 'held.json'}
SKIP_SUFFIX = {'.md', '.map'}
# the retold classics («مكتبة زمان») are many: each downloads when it is first opened, then stays offline
ON_DEMAND = ('packs/novel-z',)


def build():
    files = sorted(
        p.relative_to(APP).as_posix() for p in APP.rglob('*')
        if p.is_file() and p.name not in SKIP_NAMES and p.suffix not in SKIP_SUFFIX and not p.name.startswith('.')
        and not p.relative_to(APP).as_posix().startswith(ON_DEMAND)
    )
    digest = hashlib.sha256()
    for f in files:
        digest.update(f.encode()); digest.update((APP / f).read_bytes())
    size = sum((APP / f).stat().st_size for f in files)
    return {'v': digest.hexdigest()[:12], 'bytes': size, 'files': ['./'] + files}


def main():
    data = json.dumps(build(), ensure_ascii=False, indent=0) + '\n'
    out = APP / 'precache.json'
    if '--check' in sys.argv:
        if not out.exists() or out.read_text(encoding='utf-8') != data:
            print('app/precache.json is out of date: run python3 tools/build_precache.py'); return 1
        print('precache.json up to date'); return 0
    out.write_text(data, encoding='utf-8')
    d = json.loads(data); print(f"{len(d['files'])} files, {d['bytes'] / 1024:.0f} KB, v {d['v']}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
