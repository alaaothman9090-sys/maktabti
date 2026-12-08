# ADR 0002 — New app at /app/ with its own service worker scope

- Status: accepted (2026-12-08)
- Context: the old root `sw.js` is cache-first with scope `./` and serves stale files (audit #12). Replacing the
  live root needs the owner's approval. The new app must be testable live without touching the old one.
- Decision: the app lives at `/maktabti/app/` and registers `app/sw.js` with scope `./` (that folder). A longer
  scope wins, so once registered our worker controls app pages and the old worker does not. Pages are
  network-first (3 s), other files stale-while-revalidate; `precache.json` (generated) lists offline files.
- Consequences: the very first visit of someone who has the old worker may go through the old worker once.
  The root switch (redirect or replacement) is a later, owner-approved step. Editing the old `sw.js` to ignore
  `/app/` is proposed but waits for approval.
