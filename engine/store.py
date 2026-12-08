"""Reading and writing the engine's files. Every write goes to a temp file first, so a run that is
stopped halfway never leaves a broken file behind."""
import datetime
import gzip
import json
import os
from zoneinfo import ZoneInfo

from . import config


def load(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, path)


def save_gz(path, data):
    """Book pages are stored gzip-compressed: Arabic text shrinks to about a third, so the free site holds 3x more books."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_bytes(gzip.compress(json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0))
    os.replace(tmp, path)


def today_pacific():
    """Free allowances reset at midnight Pacific time."""
    return datetime.datetime.now(ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


STATE_FILE = config.STATE / "progress.json"


def load_state():
    st = load(STATE_FILE, {})
    st.setdefault("day", "")
    st.setdefault("used", {})
    st.setdefault("queue", [])
    st.setdefault("done", [])
    st.setdefault("skipped", [])
    st.setdefault("active", [])
    st.setdefault("popular_page", 1)
    st.setdefault("total_requests", 0)
    if st["day"] != today_pacific():
        st["day"], st["used"] = today_pacific(), {}
    return st


def save_state(st):
    save(STATE_FILE, st)


def book_dir(bid):
    return config.BOOKS / bid


def update_index(meta):
    """books/index.json: the list the app shows. Newest activity first."""
    idx_path = config.BOOKS / "index.json"
    idx = load(idx_path, {"books": []})
    row = {k: meta.get(k) for k in ("id", "title", "author", "title_orig", "author_orig", "lang", "status",
                                     "chapters_done", "chapters_total", "updated", "blurb",
                                     "pieces", "pieces_done", "format")}
    idx["books"] = [b for b in idx["books"] if b["id"] != meta["id"]] + [row]
    idx["books"].sort(key=lambda b: b.get("updated") or "", reverse=True)
    idx["count_done"] = sum(1 for b in idx["books"] if b.get("status") == "done")
    idx["updated"] = now_iso()
    save(idx_path, idx)
