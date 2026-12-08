"""Talking to free AI models. Each provider has a daily allowance; when it runs out we move to the next one,
and when all are used up the run ends and continues the next day."""
import json
import re
import time
import urllib.error
import urllib.request

from . import config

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
    """This provider has no requests left today."""


class Rejected(Exception):
    """The model refused or returned something unusable for this piece."""


def _post(url, body, headers, timeout=180):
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
        return json.loads(m.group(0))


def call_gemini(p, system, user):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{p['model']}:generateContent"
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
        "generationConfig": {"temperature": 0.6, "responseMimeType": "application/json"},
    }
    data = _post(url, body, {"x-goog-api-key": p["key"]})
    cands = data.get("candidates") or []
    if not cands or not cands[0].get("content"):
        raise Rejected(f"blocked: {data.get('promptFeedback') or cands[:1]}")
    return "".join(part.get("text", "") for part in cands[0]["content"].get("parts", []))


def call_openai(p, system, user):
    body = {"model": p["model"], "temperature": 0.6,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    data = _post(p["base"] + "/chat/completions", body, {"Authorization": f"Bearer {p['key']}"})
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        raise Rejected(f"bad answer: {str(data)[:200]}")


def call_mock(p, system, user):
    if system is META_SYSTEM:
        return json.dumps({"title": "كتاب تجريبي", "author": "مؤلف تجريبي", "blurb": "ده وصف تجريبي للكتاب. للاختبار بس."}, ensure_ascii=False)
    paras = [l for l in user.split("\n\n") if l.strip()][1:]
    return json.dumps({"title": "فصل تجريبي", "paragraphs": [f"[عامية تجريبية] {x[:60]}" for x in paras]}, ensure_ascii=False)


CALLERS = {"gemini": call_gemini, "openai": call_openai, "mock": call_mock}


class Pool:
    """Uses providers in order, respecting each one's per-minute pace and daily allowance."""

    def __init__(self, providers, used):
        self.providers = providers
        self.used = used            # {"gemini": 120, ...} for today, saved in the state file
        self.last = {}
        self.dead = set()
        self.fails = {}
        self.busy = {}

    def _fail(self, name):
        self.fails[name] = self.fails.get(name, 0) + 1
        if self.fails[name] >= 5:
            print(f"[{name}] too many errors, skipping it for this run")
            self.dead.add(name)

    def available(self):
        return [p for p in self.providers if p["name"] not in self.dead and self.used.get(p["name"], 0) < p["daily"]]

    def ask(self, system, user):
        while True:
            live = self.available()
            if not live:
                raise Exhausted("no free model available right now (busy, or today's allowance is used); the next hourly run will continue")
            p = live[0]
            gap = 60.0 / max(1, p["rpm"])
            wait = self.last.get(p["name"], 0) + gap - time.time()
            if wait > 0:
                time.sleep(wait)
            self.last[p["name"]] = time.time()
            self.used[p["name"]] = self.used.get(p["name"], 0) + 1
            try:
                return parse_json(CALLERS[p["kind"]](p, system, user)), p["name"]
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors="replace")[:400]
                print(f"[{p['name']}] HTTP {e.code}: {' '.join(msg.split())[:240]}", flush=True)
                if e.code == 429:
                    if "per day" in msg.lower() or "perday" in msg.lower() or "daily" in msg.lower():
                        print(f"[{p['name']}] daily allowance finished")
                        self.dead.add(p["name"])
                    else:
                        self._fail(p["name"])
                        delay = re.search(r'"retryDelay":\s*"(\d+)', msg)
                        time.sleep(int(delay.group(1)) + 1 if delay else 30)
                    continue
                if e.code in (401, 403, 404):
                    print(f"[{p['name']}] cannot be used ({e.code}): {msg}")
                    self.dead.add(p["name"])
                    continue
                if e.code >= 500:  # model busy: not counted against the allowance; wait longer each time
                    self.used[p["name"]] -= 1
                    self.busy[p["name"]] = self.busy.get(p["name"], 0) + 1
                    if self.busy[p["name"]] >= 6:
                        print(f"[{p['name']}] busy for now, moving on", flush=True)
                        self.dead.add(p["name"])
                    else:
                        time.sleep(min(240, 15 * 2 ** self.busy[p["name"]]))
                    continue
                raise Rejected(f"http {e.code}: {msg}")
            except (urllib.error.URLError, TimeoutError) as e:
                print(f"[{p['name']}] network: {e}")
                self._fail(p["name"])
                time.sleep(15)
                continue
            except (json.JSONDecodeError, Rejected) as e:
                raise Rejected(str(e))
