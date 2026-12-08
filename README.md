# Cast & Run

A browser-based 3-team MOBA / real-time strategy (RTS) game built with **Babylon.js**.

## 🛠 Technologies
* [Babylon.js](https://babylonjs.com) — 3D engine
* TypeScript
* Vite

## 🚀 Run
```bash
cd game
npm run dev
```
Then open `http://localhost:5173/` in your browser.

---

## 📋 Changelog

### [v0.0.10] — Footman Mob (Current)
* Added **Footman** (`Пехотинец`) mob configuration (`IFootmanEntityConfig`, `O_DEFAULT_FOOTMAN_CONFIG`) with persistence in `map.json`.
* Added **Пехотинец** to **Entity Editor** (`Редактор сущностей`) with editable stats (height, width, max HP, damage, attack cooldown, move speed, obstacle collision) and a live 2D preview in `EntityPreviewCanvas`.
* Added `FootmanView` low-poly 3D mesh (armor, helmet, shield, and sword).

### [v0.0.9] — Entity & Item Editor Polish
* Refactored **Entity Editor** (`Редактор сущностей`) to a right-side entity list with a centered inspector modal and a static `EntityPreviewCanvas` showing the hero with live height/width scaling.
* Fixed **Item Editor** (`Редактор предметов`) panel overlap, collapsed category accordions by default, and placed large/small item previews side by side.
* Disabled item preview animations, added square slot frames for all items (for shop & backpack), and adjusted staff tilt.

### [v0.0.8] — Item Editor & 15 Procedural Items
* Added **Item Editor** (`Редактор предметов`) to Developer Mode (`F2`) with a right-side category accordion (`Посох`, `Книга`, `Броня`), breadcrumb navigation, and saving items to `map.json`.
* Added a centered **Item Inspector** panel displaying the string item ID (`sid_id`) and dynamic stat management (`+ Добавить` dropdown that hides already-assigned stats and restores them on removal).
* Added dual live animated preview canvases (`ItemPreviewCanvas`) for large (`Большой вариант`) and small (`Небольшой вариант`) item variants.
* Added 15 procedural items (5 staves, 5 books, 5 armors) with dedicated 2D visual styles in `ItemVfxRenderer`.

### [v0.0.7] — Magic Editor & Spell VFX Previews
* Added **Magic Editor** (`Редактор магии`) to Developer Mode (`F2`) with right-side spell selector, breadcrumb navigation, and saving spells to `map.json`.
* Added a central **Spell Inspector** panel with string spell ID (`sid_id`), manual damage input (`i_damage`), mana cost (`i_manaCost`), projectile speed (`f_projectileSpeed`), and scale (`f_scale`).
* Added dual live animated preview canvases (`SpellPreviewCanvas`) showing a close-up inspection view alongside a Point A → Point B flight simulation.
* Added 8 procedural spell VFX renderers: `fire_ball` (Фаербол), `fire_comet` (Огненная комета), `ice_shard` (Ледяной осколок), `ice_arrow` (Ледяная стрела), `electro_field` (Область электрошока), `cannon_shot` (Ядро), `poison_orb` (Ядовитый шар), and `acid_orb` (Кислотный шар).

### [v0.0.6] — Entity Editor
* Added **Entity Editor** (`Редактор сущностей`) to Developer Mode (`F2`) with breadcrumb navigation and RMB camera panning.
* Added the **Hero** (`Герой`) accordion with sliders and numeric inputs to adjust height, width, max HP, max mana, and movement speed in real time.
* Added persistence of hero configuration (`o_heroConfig`) to `map.json` and dynamic display of mana and updated hero stats in the selection panel.

### [v0.0.5] — Per-Object Inspector
* Added per-object selection in the Object Editor (Trees, Rocks, Towers, Camps, Bases, Grass) with a bright blue highlight and base ring.
* Added a left-side inspector panel to adjust height and width individually for the selected object, overriding global category settings.
* Added yellow black-bordered indicator spheres above objects that have personal settings.
* Added a **Reset Settings** button with a confirmation dialog (`Подтвердить` / `Отмена`) to restore category defaults and remove the indicator sphere.
* Fixed page reload after saving in the Object Editor to reopen the Object Editor directly.

### [v0.0.4] — Developer Mode & Object Editor
* Added Developer Mode (`F2`) with a top banner and a root menu to switch between **Map Editor** and **Object Editor**, plus breadcrumb navigation (`Назад -> ...`).
* Added **Object Editor** with category accordions (Trees, Rocks, Towers, Camps, Bases, Grass), width/height scale sliders applied across all objects of each type, RMB camera panning, and saving scales to `map.json`.
* Fixed base marker meshes and path indicator meshes rendering at world origin when inactive.

### [v0.0.3] — Built-in Dev Map Editor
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
