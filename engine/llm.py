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
6. الرد يكون JSON بس بالشكل ده: {"title": "عنوان الفصل بالعامية أو فاضي", "paragraphs": ["فقرة", "فقرة"]}"""

META_SYSTEM = """أنت محرر كتب مصري. هيوصلك اسم كتاب ومؤلفه وبداية الكتاب.
الرد JSON بس: {"title": "اسم الكتاب بالعربي كما يعرفه القارئ المصري", "author": "اسم المؤلف بالحروف العربي", "blurb": "جملتين بالعامية المصرية عن الكتاب يشوّقوا القارئ، من غير حرق أحداث"}"""


class Exhausted(Exception):
    """No provider can take a request right now."""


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
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            raise Rejected("no json in answer")
        try:
            return json.loads(m.group(0))
        except json.JSONDecodeError as e:
            raise Rejected(f"broken json: {e}")


def call_gemini(p, model, system, user):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    if p["kind"] == "gemma":  # Gemma takes no separate system instruction and no JSON mode
        body = {"contents": [{"role": "user", "parts": [{"text": system + "\n\n---\n\n" + user}]}],
                "generationConfig": {"temperature": 0.6}}
    else:
        body = {"systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": user}]}],
                "generationConfig": {"temperature": 0.6, "responseMimeType": "application/json"}}
    data = _post(url, body, {"x-goog-api-key": p["key"]})
    cands = data.get("candidates") or []
    if not cands or not cands[0].get("content"):
        raise Rejected(f"blocked: {str(data.get('promptFeedback') or cands[:1])[:200]}")
    return "".join(part.get("text", "") for part in cands[0]["content"].get("parts", []))


def call_openai(p, model, system, user):
    body = {"model": model, "temperature": 0.6,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    data = _post(p["base"] + "/chat/completions", body, {"Authorization": f"Bearer {p['key']}"})
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        raise Rejected(f"bad answer: {str(data)[:200]}")


def call_mock(p, model, system, user):
    time.sleep(0.05)
    if system is META_SYSTEM:
        return json.dumps({"title": "كتاب تجريبي", "author": "مؤلف تجريبي", "blurb": "ده وصف تجريبي للكتاب. للاختبار بس."}, ensure_ascii=False)
    paras = [l for l in user.split("\n\n") if l.strip()][1:]
    return json.dumps({"title": "فصل تجريبي", "paragraphs": [f"[عامية تجريبية {p['name']}] {x[:60]}" for x in paras]}, ensure_ascii=False)


CALLERS = {"gemini": call_gemini, "gemma": call_gemini, "openai": call_openai, "mock": call_mock}


def log(msg):
    print(msg, flush=True)


class Pool:
    """Thread-safe: many workers can call ask() at once."""

    def __init__(self, providers, used):
        self.providers = providers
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

    def ask(self, system, user):
        while True:
            p, model, wait = self._reserve()
            if wait > 0:
                time.sleep(wait)
            name = p["name"]
            try:
                return parse_json(CALLERS[p["kind"]](p, model, system, user)), f"{name}:{model}"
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
                    n = self._count(self.busy, name, 8, "busy for now")
                    with self.lock:
                        self.next_slot[name] = time.time() + min(240, 15 * 2 ** n)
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
