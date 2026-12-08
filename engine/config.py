"""Settings for the Maktabti conversion engine. Everything comes from environment variables,
so the same code runs on GitHub Actions, on a laptop, or in tests."""
import os
from pathlib import Path

ROOT = Path(os.environ.get("MAKTABTI_ROOT", Path(__file__).resolve().parent.parent))
BOOKS = ROOT / "books"          # published, served by GitHub Pages
STATE = ROOT / "state"          # queue, progress, daily counters, work-in-progress
CATALOG = ROOT / "catalog"      # searchable Gutenberg catalog shards


def env(name, default=""):
    v = os.environ.get(name, "")
    return v.strip() if v and v.strip() else default


def env_int(name, default):
    try:
        return int(env(name, str(default)))
    except ValueError:
        return default


def env_list(name, default):
    return [m.strip() for m in env(name, default).split(",") if m.strip()]


RUN_MINUTES = env_int("RUN_MINUTES", 45)          # stop a run after this many minutes
WORKERS = env_int("WORKERS", 6)                   # requests in flight at the same time
ACTIVE_BOOKS = env_int("ACTIVE_BOOKS", 3)         # books converted side by side
CHUNK_WORDS = env_int("CHUNK_WORDS", 1100)        # words of original text per request
MAX_BOOK_WORDS = env_int("MAX_BOOK_WORDS", 160000)  # skip very long books for now
MIN_BOOK_WORDS = env_int("MIN_BOOK_WORDS", 300)    # skip fragments
MOCK = env("MOCK") == "1"                         # fake model, for tests
SOURCE_DIR = env("SOURCE_DIR")                    # read books from local files (tests)
SEED_IDS = [s for s in env("SEED_IDS").split(",") if s.strip()]
USER_AGENT = "MaktabtiBot/1.0 (free Arabic reading project)"

GEMINI_KEY = env("GEMINI_API_KEY")

# Free providers. Each has its own daily allowance and pace; "models" are tried in order
# (the next one is used if a name stops existing). A provider without a key is skipped.
PROVIDERS = [
    {"name": "gemini", "kind": "gemini", "key": GEMINI_KEY,
     "models": env_list("GEMINI_MODEL", "gemini-flash-lite-latest"),
     "daily": env_int("GEMINI_DAILY", 450), "rpm": env_int("GEMINI_RPM", 8)},
    {"name": "gemma", "kind": "gemma", "key": GEMINI_KEY,      # same free Google key, separate allowance
     "models": env_list("GEMMA_MODEL", "gemma-4-31b-it,gemma-3-27b-it,gemma-3-12b-it"),
     "daily": env_int("GEMMA_DAILY", 14000), "rpm": env_int("GEMMA_RPM", 6)},
    {"name": "gemini2", "kind": "gemini", "key": GEMINI_KEY,
     "models": env_list("GEMINI_FALLBACK_MODEL", "gemini-flash-latest"),
     "daily": env_int("GEMINI2_DAILY", 18), "rpm": env_int("GEMINI2_RPM", 4)},
    {"name": "mistral", "kind": "openai", "base": "https://api.mistral.ai/v1", "key": env("MISTRAL_API_KEY"),
     "models": env_list("MISTRAL_MODEL", "mistral-medium-latest,mistral-small-latest"),
     "daily": env_int("MISTRAL_DAILY", 6000), "rpm": env_int("MISTRAL_RPM", 40)},
    {"name": "openrouter", "kind": "openai", "base": "https://openrouter.ai/api/v1", "key": env("OPENROUTER_API_KEY"),
     "models": env_list("OPENROUTER_MODEL", ""),
     "daily": env_int("OPENROUTER_DAILY", 45), "rpm": env_int("OPENROUTER_RPM", 8)},
    {"name": "groq", "kind": "openai", "base": "https://api.groq.com/openai/v1", "key": env("GROQ_API_KEY"),
     "models": env_list("GROQ_MODEL", ""),
     "daily": env_int("GROQ_DAILY", 90), "rpm": env_int("GROQ_RPM", 10)},
]


def active_providers():
    if MOCK:
        return [{"name": "mock", "kind": "mock", "key": "x", "models": ["mock"], "daily": 10000, "rpm": 6000},
                {"name": "mock2", "kind": "mock", "key": "x", "models": ["mock"], "daily": 10000, "rpm": 6000}]
    return [dict(p) for p in PROVIDERS if p["key"] and p["models"]]


# Subjects that mean "religious text": these are never converted (kept as written, per project rules).
RELIGIOUS = ("bible", "koran", "qur", "hadith", "islam", "sermon", "theolog", "christian", "religio",
             "prayer", "church", "catholic", "protestant", "jesus", "scripture", "hymn", "devotional")
