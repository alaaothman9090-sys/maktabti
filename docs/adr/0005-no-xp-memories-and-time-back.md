# ADR 0005 — No XP or streaks: memories and «وقت رجعلك»

- Status: accepted (2026-12-08)
- Context: the old app gave XP and streaks for dhikr (audit #4). Engagement mechanics like these push screen time,
  which contradicts the vision (a warm half hour, then back to life).
- Decision: `js/core/memories.js` replaces gamification. It records minutes the phone was face-down or used as a
  tool (`addMinutes`), once-a-day marks counted as totals not streaks (`markDay`, `markCount`), and an album of
  small memories (`remember`). The alley shows «رجعلك الأسبوع ده N دقيقة». Sessions end (the TV signs off).
- Consequences: there is no global metric; the north star is measured only on each phone (stated in VISION).
