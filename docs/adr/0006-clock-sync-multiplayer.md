# ADR 0006 — Multiplayer by clock and code, with no server

- Status: accepted (2026-12-08)
- Context: café games are for friends sitting together. A realtime server costs money and needs accounts and
  personal data; the free stack has none.
- Decision: phones agree through their own clocks and a short code: the code encodes a start minute and settings,
  every phone starts at the same minute; shared content comes from a seeded RNG (`util.seeded(dayKey + code)`).
  Results are shown screen to screen, not synced.
- Consequences: phones with a wrong clock drift (acceptable within a minute). No cheating protection, by design.
  A QR code for joining is a backlog task (a small encoder, no library).
