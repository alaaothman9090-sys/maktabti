"""Split a book into chapters, and chapters into pieces small enough for one model request."""
import re

NUM = (r"(?:[ivxlcdm]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
       r"first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|the\s+\w+)")
HEADING = re.compile(
    r"^(?:chapter|chap\.|book|part|act|stave|canto|volume|letter|chapitre|kapitel|capítulo|capitolo)\s+"
    + NUM + r"\b\.?(?:[\s:.\-—]+.*)?$"
    r"|^(?:[ivxlcdm]+|\d+)\.?$|^(?:الفصل|الباب)\s.*$",
    re.I,
)
CAPS = re.compile(r"^(?:(?:[IVXLC]+|\d+)\.\s+)?(?:ADVENTURE\s+[IVXLC]+\.\s+)?[A-Z][A-Z0-9 ,;:'’\-—&]{2,60}\.?$")


def paragraphs(text):
    """Gutenberg texts wrap lines at ~70 characters; join the lines of each paragraph back together."""
    out = []
    for block in re.split(r"\n\s*\n", text):
        lines = [l.strip() for l in block.split("\n") if l.strip()]
        if lines:
            out.append(" ".join(lines))
    return out


def is_heading(p):
    p = p.strip()
    if len(p) >= 80:
        return False
    return bool(HEADING.match(p)) or (bool(CAPS.match(p)) and len(p.split()) >= 2)


def words(s):
    return len(s.split())


def chapters(text):
    """[(title, [paragraph, ...]), ...]. Text before the first heading becomes an opening section."""
    result, title, body, story = [], "", [], ""
    for p in paragraphs(text):
        if is_heading(p):
            numeral = bool(re.match(r"^(?:[ivxlcdm]+|\d+)\.?$", p.strip(), re.I))
            if not numeral:
                story = p
            if body:
                result.append((title, body))
                title = f"{story} — {p}" if numeral and story else p
            else:  # two headings in a row ("I. A SCANDAL IN BOHEMIA" then "I.") belong together
                title = f"{title} — {p}" if title else p
            body = []
            continue
        # a short line right after a heading is usually the chapter's name ("CHAPTER I." + "The Beginning")
        if title and not body and len(p) < 70 and not p.endswith((".", "!", "?", '"')):
            title = f"{title}: {p}"
            continue
        body.append(p)
    if body:
        result.append((title, body))
    if len(result) == 1 and not result[0][0]:
        result = [("", result[0][1])]
    return result


def plan(text, chunk_words):
    """The work list for one book: [{chapter, title, part, paragraphs}], in reading order."""
    work = []
    for ci, (title, body) in enumerate(chapters(text), start=1):
        part, cur, n = 1, [], 0
        for p in body:
            w = words(p)
            if cur and n + w > chunk_words:
                work.append({"chapter": ci, "title": title, "part": part, "paragraphs": cur})
                part, cur, n = part + 1, [], 0
            if w > chunk_words * 1.5:  # one giant paragraph: cut it at sentence ends
                for piece in split_long(p, chunk_words):
                    work.append({"chapter": ci, "title": title, "part": part, "paragraphs": [piece]})
                    part += 1
                continue
            cur.append(p)
            n += w
        if cur:
            work.append({"chapter": ci, "title": title, "part": part, "paragraphs": cur})
    return work


def split_long(p, limit):
    sentences = re.split(r"(?<=[.!?])\s+", p)
    out, cur = [], []
    for s in sentences:
        if cur and words(" ".join(cur + [s])) > limit:
            out.append(" ".join(cur))
            cur = []
        cur.append(s)
    if cur:
        out.append(" ".join(cur))
    return out
