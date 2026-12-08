"""One run of the engine: several requests at a time, over a few books side by side, until the time limit
or the free allowances run out. Safe to stop at any moment: every finished piece is saved straight away.

    python -m engine.run
"""
import json
import sys
import time
from collections import Counter
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

from . import chunker, config, llm, sources, store

log = llm.log


def seed_ids():
    if config.SEED_IDS:
        return [int(x) for x in config.SEED_IDS]
    return json.loads((config.ROOT / "engine" / "seed.json").read_text(encoding="utf-8"))["ids"]


def refill(st):
    seen = set(st["done"]) | set(st["skipped"]) | set(st["queue"]) | {b["gid"] for b in st["active"]}
    fresh = [i for i in seed_ids() if i not in seen]
    while not fresh and not config.SOURCE_DIR and st["popular_page"] < 400:
        try:
            fresh = [i for i in sources.popular_ids(st["popular_page"]) if i not in seen]
        except Exception as e:
            log(f"could not list popular books: {e}")
            return
        st["popular_page"] += 1
    st["queue"].extend(fresh)


def work_path(gid):
    return config.STATE / "work" / f"g{gid}.json"


def meta_path(bid):
    return store.book_dir(bid) / "meta.json"


def start_next_book(st):
    """Take books from the queue until one is suitable; returns its active record or None."""
    for _ in range(25):
        if not st["queue"]:
            refill(st)
            if not st["queue"]:
                return None
        gid = st["queue"].pop(0)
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
            log(f"skip g{gid}: {reason}")
            st["skipped"].append(gid)
            continue
        bid = f"g{gid}"
        store.save(work_path(gid), {"pieces": work})
        chapters, seen = [], {}
        for k, w in enumerate(work):
            if w["chapter"] not in seen:
                seen[w["chapter"]] = len(chapters)
                chapters.append({"n": w["chapter"], "title": w["title"], "first": k, "count": 0, "ready": []})
            chapters[seen[w["chapter"]]]["count"] += 1
        meta_out = {
            "id": bid, "format": 2, "src": "gutenberg", "src_id": gid,
            "source_url": f"https://www.gutenberg.org/ebooks/{gid}",
            "title_orig": meta.get("title", ""), "author_orig": sources.author_names(meta),
            "lang": (meta.get("languages") or ["en"])[0],
            "title": meta.get("title", ""), "author": sources.author_names(meta), "blurb": "",
            "status": "working", "auto": True, "words": words, "pieces": len(work), "pieces_done": 0,
            "chapters": chapters, "chapters_total": len(chapters), "chapters_done": 0, "updated": store.now_iso(),
        }
        store.save(meta_path(bid), meta_out)
        store.update_index(meta_out)
        log(f"start {bid}: {meta_out['title_orig']} ({words} words, {len(work)} pieces)")
        return {"gid": gid, "id": bid, "pieces": len(work), "done": [], "meta_done": False}
    return None


def convert(pool, kind, book, k, piece, meta):
    """Runs in a worker thread: returns (book, k, result, provider)."""
    if kind == "meta":
        user = (f"اسم الكتاب: {meta['title_orig']}\nالمؤلف: {meta['author_orig']}\nلغة الأصل: {meta['lang']}\n\n"
                "بداية الكتاب:\n" + "\n\n".join(piece["paragraphs"])[:3000])
        try:
            out, prov = pool.ask(llm.META_SYSTEM, user)
            return book, k, out, prov
        except llm.Rejected:
            return book, k, {}, "-"
    head = f"عنوان الفصل في الأصل: {piece['title'] or '(من غير عنوان)'}"
    user = head + "\n\n" + "\n\n".join(piece["paragraphs"])
    last = ""
    for _ in range(3):  # a refused or garbled answer is retried, usually by another model
        try:
            out, prov = pool.ask(llm.SYSTEM, user, want_json=False)
            paras = [str(p).strip() for p in (out.get("paragraphs") or []) if str(p).strip()]
            if paras and len(" ".join(paras)) > 0.25 * len(" ".join(piece["paragraphs"])):
                return book, k, {"title": str(out.get("title") or "").strip(), "paragraphs": paras}, prov
            last = "answer too short"
        except llm.Rejected as e:
            last = str(e)
    fails = book.setdefault("fails", {}).get(str(k), 0) + 1
    if fails >= 4:  # failed in four separate runs: publish the original so the book can be finished
        log(f"{book['id']} piece {k} kept in the original language after {fails} tries: {last[:160]}")
        return book, k, {"title": "", "paragraphs": piece["paragraphs"], "orig": True}, "-"
    log(f"{book['id']} piece {k} failed ({last[:160]}); it will be tried again in a later run")
    return book, k, None, "-"


def apply_meta(meta, out):
    if out:
        meta["title"] = str(out.get("title") or meta["title_orig"])[:200]
        meta["author"] = str(out.get("author") or meta["author_orig"])[:200]
        meta["blurb"] = str(out.get("blurb") or "")[:600]


def apply_piece(meta, book, k, piece, out, prov):
    page = {"k": k, "chapter": piece["chapter"], "part": piece["part"], "title": out["title"] or piece["title"],
            "paragraphs": out["paragraphs"], "orig": bool(out.get("orig")), "by": prov}
    store.save_gz(store.book_dir(book["id"]) / f"p{k:04d}.json.gz", page)
    book["done"].append(k)
    for c in meta["chapters"]:
        if c["first"] <= k < c["first"] + c["count"]:
            c["ready"] = sorted(set(c["ready"]) | {k})
            if k == c["first"] and out["title"]:
                c["title"] = out["title"]
    meta["pieces_done"] = len(book["done"])
    meta["chapters_done"] = sum(1 for c in meta["chapters"] if len(c["ready"]) >= c["count"])
    meta["updated"] = store.now_iso()


def main():
    providers = config.active_providers()
    if not providers:
        log("No AI key found. Add GEMINI_API_KEY in the repository Secrets (see README). Nothing to do.")
        return 0
    st = store.load_state()
    if st.get("current"):  # state from the older one-book engine
        st["queue"].insert(0, st["current"]["gid"])
        st["current"] = None
    deadline = time.time() + config.RUN_MINUTES * 60
    pool = llm.Pool(providers, st["used"], deadline)
    log("providers: " + ", ".join(f"{p['name']} ({p['models'][0]})" for p in providers))
    works, metas, inflight, later = {}, {}, {}, set()
    done_now, stop, queue_empty = 0, False, False

    def load_book(b):
        if b["id"] not in works:
            works[b["id"]] = store.load(work_path(b["gid"]), None)
            metas[b["id"]] = store.load(meta_path(b["id"]), None)
        return works[b["id"]] and metas[b["id"]]

    def next_job():
        nonlocal queue_empty
        busy = {(bid, k) for (bid, k) in inflight.values()}
        for b in st["active"]:
            if not load_book(b):
                log(f"restarting {b['id']}")
                st["active"].remove(b)
                st["queue"].insert(0, b["gid"])
                return next_job()
            if not b["meta_done"] and (b["id"], "meta") not in busy:
                return b, "meta", None
            left = [k for k in range(b["pieces"]) if k not in b["done"] and (b["id"], k) not in busy
                    and (b["id"], k) not in later]
            if left:
                return b, "piece", left[0]
        if len(st["active"]) < config.ACTIVE_BOOKS and not queue_empty:
            nb = start_next_book(st)
            store.save_state(st)
            if nb:
                st["active"].append(nb)
                return next_job()
            queue_empty = True
        return None

    with ThreadPoolExecutor(max_workers=config.WORKERS) as ex:
        while True:
            while not stop and len(inflight) < config.WORKERS and time.time() < deadline:
                job = next_job()
                if not job:
                    break
                b, kind, k = job
                piece = works[b["id"]]["pieces"][k if k is not None else 0]
                f = ex.submit(convert, pool, kind, b, k, piece, metas[b["id"]])
                inflight[f] = (b["id"], "meta" if kind == "meta" else k)
            if not inflight:
                break
            finished, _ = wait(list(inflight), timeout=30, return_when=FIRST_COMPLETED)
            for f in finished:
                inflight.pop(f)
                try:
                    b, k, out, prov = f.result()
                except llm.Exhausted as e:
                    if not stop:
                        log(f"stopping: {e}")
                    stop = True
                    continue
                except llm.TimeUp:
                    stop = True
                    continue
                meta = metas[b["id"]]
                if k is None:
                    apply_meta(meta, out)
                    b["meta_done"] = True
                elif out is None:  # failed this time: leave it for a later run
                    b.setdefault("fails", {})[str(k)] = b.get("fails", {}).get(str(k), 0) + 1
                    later.add((b["id"], k))
                    store.save_state(st)
                    continue
                else:
                    apply_piece(meta, b, k, works[b["id"]]["pieces"][k], out, prov)
                    done_now += 1
                    st["total_requests"] += 1
                    if len(b["done"]) >= b["pieces"]:
                        meta["status"] = "done"
                        st["done"].append(b["gid"])
                        st["active"].remove(b)
                        work_path(b["gid"]).unlink(missing_ok=True)
                        log(f"finished {b['id']}: {meta['title']}")
                store.save(meta_path(b["id"]), meta)
                store.update_index(meta)
                store.save_state(st)
            if time.time() >= deadline:
                stop = True
    store.save_state(st)
    store.save(config.STATE / "last_run.json", {"at": store.now_iso(), "pieces": done_now, "used_today": st["used"],
                                                 "books_done": len(st["done"]), "active": [b["id"] for b in st["active"]]})
    if queue_empty and not st["active"]:
        log("queue is empty: nothing left to convert")
    log(f"run finished: {done_now} pieces, used today: {st['used']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
