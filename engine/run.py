"""One run of the engine: keep converting the current book, piece by piece, until the time limit or the
free daily allowance runs out. Safe to stop at any moment: progress is saved after every piece.

    python -m engine.run
"""
import json
import sys
import time
from collections import Counter

from . import chunker, config, llm, sources, store


def seed_ids():
    if config.SEED_IDS:
        return [int(x) for x in config.SEED_IDS]
    return json.loads((config.ROOT / "engine" / "seed.json").read_text(encoding="utf-8"))["ids"]


def refill(st):
    seen = set(st["done"]) | set(st["skipped"]) | set(st["queue"])
    if st["current"]:
        seen.add(st["current"]["gid"])
    fresh = [i for i in seed_ids() if i not in seen]
    while not fresh and not config.SOURCE_DIR and st["popular_page"] < 400:
        try:
            fresh = [i for i in sources.popular_ids(st["popular_page"]) if i not in seen]
        except Exception as e:
            print("could not list popular books:", e)
            return
        st["popular_page"] += 1
    st["queue"].extend(fresh)


def work_path(gid):
    return config.STATE / "work" / f"g{gid}.json"


def start_next_book(st):
    """Take books from the queue until one is suitable. Returns the new 'current' record or None."""
    tries = 0
    while tries < 25:
        if not st["queue"]:
            refill(st)
            if not st["queue"]:
                return None
        gid = st["queue"].pop(0)
        tries += 1
        meta = sources.book_meta(gid)
        reason = None
        if not meta:
            reason = "no catalog entry"
        elif meta.get("copyright") is True:
            reason = "still under copyright"
        elif sources.is_religious(meta):
            reason = "religious text (kept as written, never converted)"
        text = None if reason else sources.book_text(gid)
        if not reason and not text:
            reason = "no plain text"
        work = chunker.plan(text, config.CHUNK_WORDS) if text else []
        words = sum(chunker.words(p) for w in work for p in w["paragraphs"])
        if not reason and words > config.MAX_BOOK_WORDS:
            reason = f"too long for now ({words} words)"
        if not reason and words < config.MIN_BOOK_WORDS:
            reason = "too short"
        if reason:
            print(f"skip g{gid}: {reason}")
            st["skipped"].append(gid)
            continue
        bid = f"g{gid}"
        parts = Counter(w["chapter"] for w in work)
        titles = {w["chapter"]: w["title"] for w in work}
        store.save(work_path(gid), {"pieces": work})
        meta_out = {
            "id": bid, "src": "gutenberg", "src_id": gid,
            "source_url": f"https://www.gutenberg.org/ebooks/{gid}",
            "title_orig": meta.get("title", ""), "author_orig": sources.author_names(meta),
            "lang": (meta.get("languages") or ["en"])[0],
            "title": meta.get("title", ""), "author": sources.author_names(meta), "blurb": "",
            "status": "working", "auto": True, "words": words,
            "chapters": [{"n": n, "title": titles[n], "parts": parts[n], "done": 0} for n in sorted(parts)],
            "chapters_total": len(parts), "chapters_done": 0, "updated": store.now_iso(),
        }
        store.save(store.book_dir(bid) / "meta.json", meta_out)
        store.update_index(meta_out)
        print(f"start g{gid}: {meta_out['title_orig']} ({words} words, {len(work)} pieces)")
        return {"gid": gid, "id": bid, "next": 0, "pieces": len(work), "meta_done": False}
    return None


def do_meta(pool, cur, meta, first_piece):
    user = (f"اسم الكتاب: {meta['title_orig']}\nالمؤلف: {meta['author_orig']}\nلغة الأصل: {meta['lang']}\n\n"
            f"بداية الكتاب:\n" + "\n\n".join(first_piece["paragraphs"])[:3000])
    try:
        out, _ = pool.ask(llm.META_SYSTEM, user)
        meta["title"] = str(out.get("title") or meta["title_orig"])[:200]
        meta["author"] = str(out.get("author") or meta["author_orig"])[:200]
        meta["blurb"] = str(out.get("blurb") or "")[:600]
    except llm.Rejected as e:
        print("meta rejected:", e)
    cur["meta_done"] = True


def do_piece(pool, cur, meta, piece):
    head = f"عنوان الفصل في الأصل: {piece['title'] or '(من غير عنوان)'}"
    user = head + "\n\n" + "\n\n".join(piece["paragraphs"])
    untranslated = False
    try:
        out, prov = pool.ask(llm.SYSTEM, user)
        paras = [str(p).strip() for p in (out.get("paragraphs") or []) if str(p).strip()]
        if not paras:
            raise llm.Rejected("empty")
        title = str(out.get("title") or "").strip()
    except llm.Rejected as e:
        print(f"piece {cur['next']} kept in the original language: {e}")
        paras, title, untranslated, prov = piece["paragraphs"], "", True, "-"

    n = piece["chapter"]
    cpath = store.book_dir(meta["id"]) / f"c{n:03d}.json"
    ch = store.load(cpath, {"n": n, "title": "", "paragraphs": [], "untranslated_parts": []})
    if piece["part"] == 1:
        ch["title"] = title or piece["title"]
        ch["title_orig"] = piece["title"]
    ch["paragraphs"].extend(paras)
    if untranslated:
        ch["untranslated_parts"].append(piece["part"])
    store.save(cpath, ch)

    for c in meta["chapters"]:
        if c["n"] == n:
            c["done"] += 1
            if piece["part"] == 1 and ch["title"]:
                c["title"] = ch["title"]
    meta["chapters_done"] = sum(1 for c in meta["chapters"] if c["done"] >= c["parts"])
    meta["updated"] = store.now_iso()
    cur["next"] += 1
    return prov


def main():
    providers = config.active_providers()
    if not providers:
        print("No AI key found. Add GEMINI_API_KEY in the repository Secrets (see README). Nothing to do.")
        return 0
    st = store.load_state()
    pool = llm.Pool(providers, st["used"])
    deadline = time.time() + config.RUN_MINUTES * 60
    pieces_done = 0
    try:
        while time.time() < deadline:
            if not st["current"]:
                st["current"] = start_next_book(st)
                store.save_state(st)
                if not st["current"]:
                    print("queue is empty: nothing left to convert")
                    break
            cur = st["current"]
            work = store.load(work_path(cur["gid"]), None)
            meta = store.load(store.book_dir(cur["id"]) / "meta.json", None)
            if not work or not meta:  # work file lost: start the book again
                print(f"restarting g{cur['gid']}")
                st["queue"].insert(0, cur["gid"])
                st["current"] = None
                continue
            if not cur["meta_done"]:
                do_meta(pool, cur, meta, work["pieces"][0])
            prov = do_piece(pool, cur, meta, work["pieces"][cur["next"]])
            pieces_done += 1
            st["total_requests"] += 1
            if cur["next"] >= cur["pieces"]:
                meta["status"] = "done"
                st["done"].append(cur["gid"])
                st["current"] = None
                work_path(cur["gid"]).unlink(missing_ok=True)
                print(f"finished {meta['id']}: {meta['title']}")
            store.save(store.book_dir(meta["id"]) / "meta.json", meta)
            store.update_index(meta)
            store.save_state(st)
            print(f"{meta['id']} piece {cur['next'] if st['current'] else 'last'} via {prov}")
    except llm.Exhausted as e:
        print("stopping:", e)
    store.save_state(st)
    store.save(config.STATE / "last_run.json", {"at": store.now_iso(), "pieces": pieces_done,
                                                 "used_today": st["used"], "books_done": len(st["done"])})
    print(f"run finished: {pieces_done} pieces, used today: {st['used']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
