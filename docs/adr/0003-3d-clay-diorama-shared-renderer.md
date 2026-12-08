# ADR 0003 — three.js r171, one shared renderer, clay-diorama look with quality tiers

- Status: accepted (2026-12-08)
- Context: the owner judged the earlier 3D "very bad". Target phones are mid-range Android. A WebGL context per
  page is expensive, and post-processing (bloom, SSAO) is too heavy for them.
- Decision: one `WebGLRenderer` and canvas for the whole app (`js/core/three-kit.js`). Art direction: matte clay
  materials, rounded boxes, ACES tone mapping, one shadow-casting sun plus hemisphere light, CSS gradient sky
  behind a transparent canvas, fog, additive glow points instead of bloom, procedural canvas textures (cobbles,
  plaster bump, planks). Static pieces are merged per material (`st.batch()`), so the alley is ~35k triangles
  and a few dozen draw calls. Tiers: `high`, `low`, `flat` (2D) chosen from WebGL support, memory and cores,
  overridable with `?q=` or the room's drawer; a frame governor drops `high` to `low` live.
- Consequences: every place must ship a 2D path. Places share one stage at a time; the router frees it.
