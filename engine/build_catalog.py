"""Builds the searchable catalog of every free book in Project Gutenberg, split into small files
the app loads only when someone searches.

    python -m engine.build_catalog [path/to/pg_catalog.csv]
"""
import csv
import gzip
import io
import sys

from . import config, sources, store

CSV_URLS = ["https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz",
            "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv"]
SHARD = 6000


def short_author(a):
    a = a.split(";")[0].strip()
    a = a.split(", ")[0] if a.count(",") == 0 else a
    parts = [p.strip() for p in a.split(",")]
    if len(parts) >= 2 and not parts[1][:1].isdigit():
        return f"{parts[1]} {parts[0]}"
    return parts[0]


def download():
    last = None
    for url in CSV_URLS:
        try:
            data = sources.http_get(url, binary=True)
            return (gzip.decompress(data) if url.endswith(".gz") else data).decode("utf-8", errors="replace")
        except Exception as e:
            print("catalog source failed:", url, e)
            last = e
    raise RuntimeError(f"no catalog source worked: {last}")


def main(argv):
    raw = open(argv[1], encoding="utf-8").read() if len(argv) > 1 else download()
    rows = []
    for r in csv.DictReader(io.StringIO(raw)):
        if r.get("Type") != "Text":
            continue
        subjects = (r.get("Subjects", "") + " " + r.get("Bookshelves", "")).lower()
        title = " ".join(r.get("Title", "").split())
        rows.append([int(r["Text#"]), title[:160], short_author(r.get("Authors", ""))[:80],
                     r.get("Language", "")[:12], 1 if any(k in subjects for k in config.RELIGIOUS) else 0])
    rows.sort(key=lambda x: x[0])
    shards = [rows[i:i + SHARD] for i in range(0, len(rows), SHARD)]
    for i, s in enumerate(shards):
        store.save(config.CATALOG / f"pg-{i:02d}.json", s)
    store.save(config.CATALOG / "meta.json", {"count": len(rows), "shards": len(shards), "updated": store.now_iso(),
                                              "fields": ["id", "title", "author", "lang", "religious"]})
    print(f"catalog: {len(rows)} books in {len(shards)} files")


if __name__ == "__main__":
    main(sys.argv)
