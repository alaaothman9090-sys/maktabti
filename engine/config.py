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


RUN_MINUTES = env_int("RUN_MINUTES", 45)          # stop a run after this many minutes
CHUNK_WORDS = env_int("CHUNK_WORDS", 1100)        # words of original text per request
MAX_BOOK_WORDS = env_int("MAX_BOOK_WORDS", 160000)  # skip very long books for now
MIN_BOOK_WORDS = env_int("MIN_BOOK_WORDS", 300)    # skip fragments
MOCK = env("MOCK") == "1"                         # fake model, for tests
SOURCE_DIR = env("SOURCE_DIR")                    # read books from local files (tests)
SEED_IDS = [s for s in env("SEED_IDS").split(",") if s.strip()]
USER_AGENT = "MaktabtiBot/1.0 (free Arabic reading project; one book at a time)"

# Each provider: a free model with its own daily allowance. Disabled when its key is missing.
PROVIDERS = [
    {
        "name": "gemini",
        "kind": "gemini",
        "key": env("GEMINI_API_KEY"),
        "model": env("GEMINI_MODEL", "gemini-flash-lite-latest"),
        "daily": env_int("GEMINI_DAILY", 450),
        "rpm": env_int("GEMINI_RPM", 8),
    },
    {   # same free key, second model: used when the first one is busy
        "name": "gemini2",
        "kind": "gemini",
        "key": env("GEMINI_API_KEY"),
        "model": env("GEMINI_FALLBACK_MODEL", "gemini-flash-latest"),
        "daily": env_int("GEMINI2_DAILY", 18),
        "rpm": env_int("GEMINI2_RPM", 4),
    },
    {
        "name": "openrouter",
        "kind": "openai",
        "base": "https://openrouter.ai/api/v1",
        "key": env("OPENROUTER_API_KEY"),
        "model": env("OPENROUTER_MODEL"),
        "daily": env_int("OPENROUTER_DAILY", 45),
        "rpm": env_int("OPENROUTER_RPM", 8),
    },
    {
        "name": "groq",
        "kind": "openai",
        "base": "https://api.groq.com/openai/v1",
        "key": env("GROQ_API_KEY"),
        "model": env("GROQ_MODEL"),
        "daily": env_int("GROQ_DAILY", 400),
        "rpm": env_int("GROQ_RPM", 10),
    },
]


def active_providers():
    if MOCK:
        return [{"name": "mock", "kind": "mock", "key": "x", "model": "mock", "daily": 10000, "rpm": 6000}]
    return [p for p in PROVIDERS if p["key"] and p["model"]]


# Subjects that mean "religious text": these are never converted (kept as written, per project rules).
RELIGIOUS = ("bible", "koran", "qur", "hadith", "islam", "sermon", "theolog", "christian", "religio",
             "prayer", "church", "catholic", "protestant", "jesus", "scripture", "hymn", "devotional")
