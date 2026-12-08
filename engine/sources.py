"""Where books come from: Project Gutenberg (public domain), through the Gutendex JSON API.
Tests can point SOURCE_DIR at local files instead of the network."""
import json
import re
import time
import urllib.request
from pathlib import Path

from . import config

GUTENDEX = "https://gutendex.com/books"


def http_get(url, binary=False, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
                return data if binary else data.decode("utf-8", errors="replace")
        except Exception as e:  # network hiccup: wait and retry
            last = e
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"download failed: {url}: {last}")


def _local(name):
    p = Path(config.SOURCE_DIR) / name
    return p.read_text(encoding="utf-8") if p.exists() else None


def book_meta(gid):
    """Title, authors, languages, subjects for one Gutenberg book."""
    if config.SOURCE_DIR:
        raw = _local(f"g{gid}.json")
        if raw is None:
            return None
        return json.loads(raw)
    try:
        return json.loads(http_get(f"{GUTENDEX}/{gid}"))
    except Exception:
        return None


def popular_ids(page):
    """IDs of the most downloaded books (Gutendex sorts by popularity), used when the seed list runs out."""
    if config.SOURCE_DIR:
        return []
    data = json.loads(http_get(f"{GUTENDEX}/?page={page}&copyright=false"))
    return [b["id"] for b in data.get("results", []) if b.get("media_type") == "Text"]


START = re.compile(r"\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n", re.I)
END = re.compile(r"\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG", re.I)


def strip_gutenberg(text):
    """Keep only the book itself: drop the Project Gutenberg header, footer and licence."""
    text = text.replace("\r\n", "\n").replace("﻿", "")
    m = START.search(text)
    if m:
        text = text[m.end():]
    m = END.search(text)
    if m:
        text = text[:m.start()]
    # common front-matter lines that are not part of the book
    text = re.sub(r"^\s*(Produced by|Transcribed by|E-text prepared by)[^\n]*(\n[^\n]+)*\n", "", text, flags=re.I)
    return text.strip()


def book_text(gid):
    if config.SOURCE_DIR:
        raw = _local(f"g{gid}.txt")
        return strip_gutenberg(raw) if raw else None
    for url in (f"https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt",
                f"https://www.gutenberg.org/ebooks/{gid}.txt.utf-8"):
        try:
            return strip_gutenberg(http_get(url))
        except Exception:
            continue
    return None


def is_religious(meta):
    words = " ".join(meta.get("subjects", []) + meta.get("bookshelves", [])).lower()
    return any(k in words for k in config.RELIGIOUS)


def author_names(meta):
    names = []
    for a in meta.get("authors", []):
        n = a.get("name", "")
        if ", " in n:  # "Doyle, Arthur Conan" -> "Arthur Conan Doyle"
            last, first = n.split(", ", 1)
            n = f"{first} {last}"
        names.append(n)
    return ", ".join(names)
