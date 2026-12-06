# Cast & Run

A browser-based 3-team MOBA / real-time strategy (RTS) game built with **Babylon.js**.

## 🛠 Technologies
* [Babylon.js](https://babylonjs.com) — 3D engine
* TypeScript
* Vite

---

## 📋 Changelog

### [v0.0.3] — Built-in Dev Map Editor (Current)
* Added the in-browser dev map editor (`F2` or `?editor=1`) with live save to `map.json` and JSON download.
* Added placement, moving, and deletion for trees, rocks, towers, camps, lanes, river, and grass brush.
* Added automatic 3D width arrow handles on lane/river nodes, camp edge sector deformation, and a ruler tool with `Shift` waypoints and lane length labels.

### [v0.0.2] — Hero Movement, Selection & Camera Controls
* Added the wizard hero stub outside the Blue base gate.
* Added RMB click-to-move and `Shift + RMB` command queue with a black-outlined dotted path and glowing 3D waypoint markers (pulsing ring + floating crystal).
* Added LMB click and drag-box selection with an info panel (without interrupting hero movement).
* Added `Alt + LMB` camera orbit and tilt, plus `Space` to re-center on the hero.

### [v0.0.1] — Base Environment
* Created the 200×200 square map with 3 team bases (Red, Blue, Green), lanes, outpost towers, and neutral camp clearings.
* Added a shallow walkable river crossing the lanes.
* Scattered low-poly trees, rocks, and grass tufts using GPU thin instances.
* Configured basic lighting, fog, and RTS camera panning/zooming.

### Roadmap
* [x] Hero Movement & Camera Controls.
* [ ] Collisions and obstacle-avoidance pathfinding.
* [x] Built-in dev map editor (place/move/save map objects to JSON).
* [ ] Auto-casting spellbook combat system and creeps/mobs.
