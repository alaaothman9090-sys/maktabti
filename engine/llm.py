"""Talking to free AI models. Several requests run at once; each provider keeps its own pace and daily
allowance, and every request goes to whichever provider has the next free slot. When all of them are
used up or busy, the run ends and the next hourly run continues."""
import json
import re
import threading
import time
import urllib.error
import urllib.request

SYSTEM = """أنت مترجم أدبي محترف. مهمتك تحويل النص اللي هيوصلك (بأي لغة) لعامية مصرية بسيطة وسلسة، يفهمها أي مصري.
القواعد:
1. حوّل النص كله بالكامل، جملة جملة. ممنوع التلخيص، وممنوع تشيل أي حدث أو حوار، وممنوع تضيف تعليق من عندك.
2. السرد والحوار الاتنين بالعامية المصرية البسيطة، من غير ألفاظ خارجة.
3. خلّي أسماء الأشخاص والأماكن زي ما هي، مكتوبة بالحروف العربي.
4. حافظ على تقسيم الفقرات: كل فقرة في الأصل تبقى فقرة عندك.
5. لو فيه آية قرآنية أو حديث نبوي، اكتبه بنصه العربي الفصيح بالظبط بين « » ومن غير أي تغيير.
6. شكل الرد: أول سطر يبدأ بكلمة «العنوان:» وبعدها عنوان الفصل بالعامية (أو سيبه فاضي لو مفيش عنوان). بعده سطر فاضي، وبعدين الفقرات، وبين كل فقرة والتانية سطر فاضي. من غير أي كلام قبل أو بعد، ومن غير علامات تنسيق."""

META_SYSTEM = """أنت محرر كتب مصري. هيوصلك اسم كتاب ومؤلفه وبداية الكتاب.
الرد JSON بس: {"title": "اسم الكتاب بالعربي كما يعرفه القارئ المصري", "author": "اسم المؤلف بالحروف العربي", "blurb": "جملتين بالعامية المصرية عن الكتاب يشوّقوا القارئ، من غير حرق أحداث"}"""


class Exhausted(Exception):
    """No provider can take a request right now."""


class TimeUp(Exception):
    """The run reached its time limit; the next run continues."""


class Rejected(Exception):
    """The model refused or returned something unusable for this piece."""


def _post(url, body, headers, timeout=240):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def parse_json(text):
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        dec = json.JSONDecoder()
        for m in re.finditer(r"\{", text):  # first complete object, ignoring anything after it
            try:
                obj, _ = dec.raw_decode(text[m.start():])
                if isinstance(obj, dict):
                    return obj
            except json.JSONDecodeError:
                continue
        raise Rejected("no usable json in answer")


def parse_piece(text):
    """Title line, then paragraphs separated by blank lines. Plain text cannot come back 'broken' like JSON can."""
    t = re.sub(r"^```[a-zA-Z]*\s*|\s*```$", "", text.strip())
    if t.startswith("{"):
        try:
            d = json.loads(t)
            return {"title": str(d.get("title") or ""), "paragraphs": [str(x) for x in d.get("paragraphs") or []]}
        except json.JSONDecodeError:
            pass
    lines = t.split("\n")
    title = ""
    if lines and re.match(r"^\s*[*#]*\s*(العنوان|عنوان الفصل)\s*[:：]", lines[0]):
        title = lines[0].split(":", 1)[-1].split("：", 1)[-1].strip(" *#")
        lines = lines[1:]
    body = "\n".join(lines).strip()
    paras = [re.sub(r"\s*\n\s*", " ", x).strip(" *") for x in re.split(r"\n\s*\n", body) if x.strip()]
    if len(paras) <= 1 and body.count("\n") >= 3:
        paras = [l.strip(" *") for l in body.split("\n") if l.strip()]
    if not paras:
        raise Rejected("empty answer")
    return {"title": title, "paragraphs": paras}


def call_gemini(p, model, system, user, want_json):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    if p["kind"] == "gemma":  # Gemma takes no separate system instruction and no JSON mode
        body = {"contents": [{"role": "user", "parts": [{"text": system + "\n\n---\n\n" + user}]}],
                "generationConfig": {"temperature": 0.6}}
    else:
        cfg = {"temperature": 0.6, "maxOutputTokens": 16000}
        if want_json:
            cfg["responseMimeType"] = "application/json"
        body = {"systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": user}]}], "generationConfig": cfg}
    data = _post(url, body, {"x-goog-api-key": p["key"]})
    cands = data.get("candidates") or []
    if not cands or not cands[0].get("content"):
        raise Rejected(f"blocked: {str(data.get('promptFeedback') or cands[:1])[:200]}")
    # thinking models send their reasoning as separate "thought" parts: keep only the answer
    return "".join(part.get("text", "") for part in cands[0]["content"].get("parts", []) if not part.get("thought"))


def call_openai(p, model, system, user, want_json):
    body = {"model": model, "temperature": 0.6,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    data = _post(p["base"] + "/chat/completions", body, {"Authorization": f"Bearer {p['key']}"})
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        raise Rejected(f"bad answer: {str(data)[:200]}")


def call_mock(p, model, system, user, want_json):
    time.sleep(0.05)
    if system is META_SYSTEM:
        return json.dumps({"title": "كتاب تجريبي", "author": "مؤلف تجريبي", "blurb": "ده وصف تجريبي للكتاب. للاختبار بس."}, ensure_ascii=False)
    paras = [l for l in user.split("\n\n") if l.strip()][1:]
    return "العنوان: فصل تجريبي\n\n" + "\n\n".join(f"[عامية تجريبية {p['name']}] {x[:60]}" for x in paras)


CALLERS = {"gemini": call_gemini, "gemma": call_gemini, "openai": call_openai, "mock": call_mock}


def log(msg):
    print(msg, flush=True)


class Pool:
    """Thread-safe: many workers can call ask() at once."""

    def __init__(self, providers, used, deadline=None):
        self.providers = providers
        self.deadline = deadline    # no request is started after this moment
        self.used = used            # {"gemini": 120, ...} for today, saved in the state file
        self.next_slot = {}
        self.dead = set()
        self.fails, self.busy = {}, {}
        self.model_i = {p["name"]: 0 for p in providers}
        self.lock = threading.Lock()

    def _live(self):
        return [p for p in self.providers if p["name"] not in self.dead and self.used.get(p["name"], 0) < p["daily"]]

    def _reserve(self):
        """Pick the provider whose next free slot comes first, and book that slot."""
        with self.lock:
            live = self._live()
            if not live:
                raise Exhausted("no free model available right now (busy, or today's allowance is used); "
                                "the next hourly run will continue")
            now = time.time()
            p = min(live, key=lambda q: self.next_slot.get(q["name"], 0))
            slot = max(now, self.next_slot.get(p["name"], 0))
            if self.deadline and slot > self.deadline:
                raise TimeUp("this run's time is up")
            self.next_slot[p["name"]] = slot + 60.0 / max(1, p["rpm"])
            self.used[p["name"]] = self.used.get(p["name"], 0) + 1
            model = p["models"][min(self.model_i[p["name"]], len(p["models"]) - 1)]
            return p, model, slot - now

    def _count(self, table, name, limit, why):
        with self.lock:
            table[name] = table.get(name, 0) + 1
            if table[name] >= limit and name not in self.dead:
                log(f"[{name}] {why}, not using it for the rest of this run")
                self.dead.add(name)
            return table[name]

    def ask(self, system, user, want_json=True):
        while True:
            p, model, wait = self._reserve()
            if wait > 0:
                time.sleep(wait)
            name = p["name"]
            try:
                raw = CALLERS[p["kind"]](p, model, system, user, want_json)
                return (parse_json(raw) if want_json else parse_piece(raw)), f"{name}:{model}"
            except urllib.error.HTTPError as e:
                msg = " ".join(e.read().decode(errors="replace").split())[:240]
                log(f"[{name}:{model}] HTTP {e.code}: {msg}")
                low = msg.lower()
                if e.code in (400, 404) and ("model" in low and ("not found" in low or "not supported" in low or "does not exist" in low or "invalid" in low)):
                    with self.lock:
                        self.used[name] -= 1
                        self.model_i[name] += 1
                        if self.model_i[name] >= len(p["models"]):
                            log(f"[{name}] none of its model names work")
                            self.dead.add(name)
                    continue
                if e.code == 429:
                    with self.lock:
                        self.used[name] -= 1
                    if "per day" in low or "perday" in low or "daily" in low or "per_day" in low:
                        log(f"[{name}] today's allowance is finished")
                        with self.lock:
                            self.dead.add(name)
                        continue
                    n = self._count(self.fails, name, 8, "too many rate-limit replies")
                    d = re.search(r'"retryDelay":\s*"(\d+)', msg)
                    with self.lock:
                        self.next_slot[name] = time.time() + (int(d.group(1)) + 1 if d else 20 * n)
                    continue
                if e.code in (401, 403):
                    with self.lock:
                        self.dead.add(name)
                    continue
                if e.code >= 500:  # busy: not counted, and the provider rests a little longer each time
                    with self.lock:
                        self.used[name] -= 1
                    n = self._count(self.busy, name, 6, "busy for now")
                    with self.lock:
                        self.next_slot[name] = time.time() + min(120, 10 * 2 ** n)
                    continue
                raise Rejected(f"http {e.code}: {msg}")
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                log(f"[{name}] network: {e}")
                with self.lock:
                    self.used[name] -= 1
                self._count(self.fails, name, 8, "too many network errors")
                time.sleep(10)
                continue
            except Rejected as e:
                raise Rejected(f"{name}:{model}: {e}")
