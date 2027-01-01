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

### [v0.2.2] — 3D Focusar Mage Tower, Animated Spire, Orbiting Discs & Faction VFX (Current)
- **3D Focusar Model & Per-Faction Recoloring (`Mage_Tower.glb`, `FocusarBuilder`, `MapWorld`):**
  - Replaced procedural Focusar main buildings with the 3D `Mage_Tower.glb` model rendered via `4×4` spatial chunks (`ChunkedThinInstanceLayer`), a ~24-triangle `focusar_shadow_proxy`, brightened per-faction roofs/windows/stonework (`TextureTeamRecolorHelper`), and boot loading screen progress (`Загрузка модели: Главное здание (Фокусар)`).
- **Runtime GLB Component Splitting (`MeshComponentSplitter`):**
  - Added triangle-connectivity Union-Find splitting of `Mage_Tower.glb` into static tower body, canonical floating runestone disc, central spire crystal, and orbiting spire ribbon while preserving glTF `overrideMaterialSideOrientation` and generating seamless 3D-projected UVs for the spire ribbon.
- **Animated Orbiting Runestone Discs (`FocusarBuilder`, `MapWorld`, `Game`):**
  - Re-aligned the 4 floating discs into an evenly spaced 90° circular orbit around the tower with independent out-of-phase vertical bobbing and a snug pastel faction-colored inner glow (`ALPHA_ADD`), updated every frame with zero GPU buffer reallocations (`thinInstanceBufferUpdated`).
- **Spire Crystal, Pulsing Faction Ribbon & Energy Basin VFX (`FocusarBuilder`, `MapWorld`):**
  - Animated the central spire crystal with slow serene rotation, gentle levitation, and an occasional soft camera-facing radial faction glow that fades completely to invisible between pulses.
  - Added an independently swirling spire ribbon with seamless procedural pulsing magma/plasma palettes per faction (fiery lava for red, arcane blue plasma for blue, emerald fel-fire for green) and animated UV scrolling.
  - Added a glowing faction-colored circular energy basin directly beneath the crystal (`y = 9.18`) and 8 dense, saturated, contour-hugging magical flame ribbons rising asynchronously from the roof collar along the crown struts and spikes.

### [v0.2.1] — 3D Defense Towers, Faction Recoloring, Rotation & 3D Depth-Tested Projectiles
- **3D Defense Tower Model (`Defense_Tower_1.glb`, `TowerBuilder`, `MapWorld`):**
  - Replaced procedural outpost towers with the 3D `Defense_Tower_1.glb` model rendered via `6×6` spatial chunks (`ChunkedThinInstanceLayer`), a ~24-triangle `tower_shadow_proxy`, and live boot loading screen progress (`Загрузка модели: Башня`).
- **Per-Faction Tower Recoloring (`TextureTeamRecolorHelper`):**
  - Added UV height-masked runtime recoloring for faction roofs (`sid_blue`, `sid_red`, `sid_green`), muted faction-tinted glowing windows, and lightened weathered gray castle stonework across all factions.
- **Tower Combat & Editor Enhancements (`BuildingEditorOverlay`, `BuildingPreviewCanvas`, `SelectedObjectOverlay`, `TowerCombatManager`):**
  - Scaled tower projectile launch point and HP bar height proportionally with tower model height (`F_TOWER_TARGET_HEIGHT`) and offset projectile spawn outward (`f_muzzleOffset`) toward the target.
  - Added a **«Высота выстрела»** (`f_attackHeightRatio`) slider in Building Editor with a live red launch marker on the 2D building preview canvas.
  - Added an independent **«Поворот»** (`f_rotY`, `0°–360°`) slider for individual towers and focusars that does not override global category settings.
- **3D Depth-Tested Projectiles & Trails (`SpellProjectileOverlayRenderer`, `SpellProjectileRenderer`):**
  - Replaced the 2D `<canvas>` projectile overlay with native 3D Babylon.js billboards and a batched 3D ribbon trail so tower roofs, walls, and trees properly occlude projectiles via the GPU Z-buffer.
  - Added a subtle dark contour outline to trails, misty quadratic fade, 30% slimmer trail width, larger crisp projectile sprites, and removed static baked micro-tails.
- **Workspace Skills (`.agents/skills/`):** Added `make_model` and `release_version` project workflow skills.

### [v0.2.0] — 3D GLB Models, Tree Rendering Optimization, Loading Screen & Match Flow
- **3D GLB Asset Pipeline (`GlbModelLoader`, `@babylonjs/loaders`, `scripts/optimize-glb.mjs`):**
  - Added reusable `.glb` model loading and normalization (grounded at `y = 0`, centered X/Z, scaled to target height) and replaced procedural trees with the 3D `Pine_Tree_1.glb` model.
  - Added `npm run optimize-glb` local optimization script (`@gltf-transform` + `meshoptimizer`).
- **Major Rendering & Editor Performance Optimizations:**
  - **6×6 Spatial Chunks & Frustum Culling (`ChunkedThinInstanceLayer`):** Split thin-instanced trees into `6×6` spatial chunks with per-chunk `BoundingInfo` and shared materials/textures so off-screen chunks are culled by Babylon.js.
  - **Lightweight Tree Shadow Proxy (`tree_shadow_proxy`, `SceneLightingRig`):** Excluded high-poly `.glb` trees from `ShadowGenerator` and cast directional shadows from a ~24-triangle camera-hidden (`layerMask`) proxy mesh with zero self-shadowing.
  - **Smooth Live Editor Updates (`TerrainSplatmapGenerator`, `MapWorld`):** Reused GPU instance matrix buffers in-place (`thinInstanceBufferUpdated`) when scaling, cached road/dirt splatmap masks, and merged 348 forest-floor circles into a single compound-path blur pass (`updateForestFloorOnly`) with `willReadFrequently: true`.
- **Interactive Loading Screen (`LoadingScreen`, `MapWorld.loadModelsAsync`):** Added a live progress bar, percentage readout, current stage/model label (e.g. `Загрузка модели: Дерево`), and MB/asset download progress during boot.
- **Object Editor — Tree Turf Radius (`f_turfRadius`):** Added a dedicated **«Радиус дёрна»** (`0.00–2.50`) slider for trees globally and per-tree, decoupled from tree width scaling and persisted in `map.json`.
- **Focusar, Victory / Defeat Flow & Mob/VFX Polish:**
  - Added the **Focusar** mage tower (`FocusarBuilder`), team defeat handling, 3-second slow-motion slowdown on match end, and Victory / centered `DEFEAT` banners.
  - Improved mob crowd steering, waypoint gate arrival, configurable waypoint radius slider with 3D rings, collapsible Event Editor panel, and smoother spell projectile tracking and trails.
- **Task Tracking Workflow (`game_concept/tasks/`):** Added a per-task Markdown tracker (`game_concept/tasks/` and `done/`) documented in `AGENTS.md`.

### [v0.0.15] — Hero Spell Combat, Stylized RTS Lighting & Splatmapped Island Terrain
- **Hero Spell Combat (`EntityEditorOverlay`, `MobSimulationSystem`, `TowerCombatManager`):** Added an "Атака героя" spell selector and damage override in the Entity Editor. The hero now automatically attacks the nearest enemy unit or enemy tower within vision range using the bound spell, and enemy towers can target and damage the hero.
- **Circular Island & Splatmapped Terrain:** Converted the map terrain and bounds into a circular island with unified splatmapped terrain, height-blended grass, roads, trampled earth, and a smooth radial alpha fade on bases.
- **Stylized RTS Lighting & Post-Processing:** Added stylized RTS lighting, soft PCF shadows, and a post-processing pipeline.
- **DevMode Vision Modes (`DevModeOverlay`, `DevModeController`):** Added a `Выкл.` vision mode button (selected by default) to disable vision radius rendering in Developer Mode, and renamed the remaining modes to `Вкл. всем` and `Объединить`.
- **Performance & Bug Fixes:**
  - Fixed a ~1.5s freeze on tower destruction by updating tower GPU instances via `MapWorld.updateTowerInstancesOnly()` without rebuilding the terrain splatmap, and caching frozen debris materials in `TowerCombatManager`.
  - Preserved `sid_spellId`, `i_attackDamage`, and `is_impassable` in `cloneHeroConfig()` when saving/loading `map.json`.

### [v0.0.14] — Tower Combat, In-Scene Spell VFX & 1500+ Mobs Performance
- **Tower Combat & Spell Binding (`TowerCombatManager`, `BuildingEditorOverlay`):** Towers now actively attack enemy mobs within their vision radius, and any spell/skill can be bound to a tower (with icon preview in the Building Editor).
- **In-Scene Spell Projectile VFX (`SpellProjectileOverlayRenderer`):** Added unified in-scene projectile rendering with Bezier arc trajectories, ribbon trails, impact effects, distance-based scaling, and flight completion to the target's last position if it dies mid-air.
- **Spatial Hash Grid (`SpatialHashGrid`):** Replaced $O(N^2)$ / $O(N \times M)$ mob-to-mob, mob-to-obstacle, look-ahead steering, and target-search loops in `MobSimulationSystem` with zero-allocation spatial hash grid queries and squared-distance checks.
- **Thin Instances Mob Rendering (`FootmanBatchRenderer`):** Batched all footmen (body, team-colored gear, optional vision rings, and billboard HP bars) into 2–5 draw calls instead of 4–6 meshes per mob, raising smooth 60 FPS capacity from ~36 to **1500+ mobs**.
- **Pathfinding Optimization (`ObstaclePathfinder`):** Replaced linear open-list scan with a binary min-heap (`GridNodeMinHeap`), added cached spatial grid checks for `isPointBlocked` / `pushOutsideObstacles`, AABB pre-checks in `hasLineOfSight`, and a per-frame pathfinding budget (`3` per frame) to eliminate spawn-wave spikes.
- **HUD Entity Counter:** Added live `Entities: N` counter next to the FPS badge in `HudOverlay`.
- **Bug Fixes:**
  - Preserved `sid_team` in `EventEditorOverlay.readFormConfig()` when editing spawn settings (count, timer, etc.).
  - Scaled tower projectile 2D overlay (`SpellProjectileOverlayRenderer`) inversely with camera distance.
  - Let tower projectiles finish flight to the last known target position when the target mob dies mid-air.

### [v0.0.13] — Editor Architecture Refactoring & Performance
- **SOLID / SRP Refactoring:** Decomposed `MapEditorController` from 2362 lines down to ~790 lines into focused modules (`DevModeController`, `EventEditorController`, `SubEditorsController`, `EditorPointerController`, `EditorInputController`, `MapDragDropController`, `MapWidthHandleController`, `PlacedEntityInspectorOverlay`).
- **Modular Editor Structure:** Organized `game/src/editor/` into clear directories (`controllers/`, `tools/`, `visuals/`, `simulation/`, `services/`, `overlays/`, `previews/`, `types/`, `vfx/`).
- **Performance & Bug Fixes:** Fixed shared `a_waypoints` mutation on mob spawn, added texture caching in `FloatingDamageManager`, smoothed frame delta in `Game.ts`, and resolved TypeScript interface gaps in `IDevEditorHandle`.

### [v0.0.12] — Event Editor & Mob Spawn Points
* Added **Event Editor** (`EventEditorOverlay`) to Developer Mode (`F2`) with right-side event menu (`Точка спавна`) and full editor mode isolation (mouse panning, blocked gameplay input).
* Added **Mob Spawn Point** creation and editing:
  * **Spawn Conditions:** Continuous spawn (`1–120s` interval) and Quiet spawn (visibility radius with live 3D green ring, no-mobs check, and countdown timer).
  * **Mob Group:** Available/selected mob lists with per-mob quantity controls.
  * **Action & Waypoints:** `Without action` or `Run to the selected point` with interactive map waypoint picking (`Shift` multi-placement, `Esc` cancel), 3D waypoint markers, and route line visualization.
  * **Map Placement & Management:** Cursor-following 3D target marker, click-to-edit placed spawn points with per-point saved settings, relocation, and deletion.

### [v0.0.11] — Vision Radius, Building Editor & Map Placement
* Added **Vision Radius** (`f_visionRadius`) for Hero, Footman, and Towers, with team-colored boundary rings visible only in root Developer Mode (`F2`) and a toggleable **Merged Vision** mode (`MergedVisionIndicator`) that merges overlapping team boundaries without interior intersections.
* Added **Building Editor** (`BuildingEditorOverlay` + `BuildingPreviewCanvas`) with tower scale, HP, vision radius, obstacle collision, team selection, and per-tower map inspector (team change & delete).
* Added **Map Placement** for both **Buildings (Towers)** and **Entities (Hero & Footman)** with a 3D cursor ghost preview, `Shift` multi-placement, `Esc` cancel, and in-game selection (`SelectableRegistry`).
* Hid dashed path lines and intermediate waypoints in normal gameplay (visible only in Developer Mode).

### [v0.0.10] — Collisions & Obstacle-Avoidance Pathfinding
* Implemented **Collisions & Obstacle-Avoidance Pathfinding** via `ObstaclePathfinder` (local-grid A* search with line-of-sight smoothing and obstacle push-out) integrated into `HeroController` and `MapLayout.getImpassableObstacles()`.
* Added `is_blockedByObstacles` toggle in **Entity Editor** and `MapLayout` config.
* Added **Footman** mob configuration (`IFootmanEntityConfig`), editor entry with live 2D preview (`EntityPreviewCanvas`), and `FootmanView` 3D mesh.

### [v0.0.9] — Entity & Item Editor Polish
* Refactored **Entity Editor** to a right-side entity list with a centered inspector modal and a static `EntityPreviewCanvas` showing the hero with live height/width scaling.
* Fixed **Item Editor** panel overlap, collapsed category accordions by default, and placed large/small item previews side by side.
* Disabled item preview animations, added square slot frames for all items (for shop & backpack), and adjusted staff tilt.

### [v0.0.8] — Item Editor & 15 Procedural Items
* Added **Item Editor** to Developer Mode (`F2`) with a right-side category accordion (Staves, Books, Armors), breadcrumb navigation, and saving items to `map.json`.
* Added a centered **Item Inspector** panel displaying the string item ID (`sid_id`) and dynamic stat management (`+ Add` dropdown that hides already-assigned stats and restores them on removal).
* Added dual live animated preview canvases (`ItemPreviewCanvas`) for large and small item variants.
* Added 15 procedural items (5 staves, 5 books, 5 armors) with dedicated 2D visual styles in `ItemVfxRenderer`.

### [v0.0.7] — Magic Editor & Spell VFX Previews
* Added **Magic Editor** to Developer Mode (`F2`) with right-side spell selector, breadcrumb navigation, and saving spells to `map.json`.
* Added a central **Spell Inspector** panel with string spell ID (`sid_id`), manual damage input (`i_damage`), mana cost (`i_manaCost`), projectile speed (`f_projectileSpeed`), and scale (`f_scale`).
* Added dual live animated preview canvases (`SpellPreviewCanvas`) showing a close-up inspection view alongside a Point A → Point B flight simulation.
* Added 8 procedural spell VFX renderers: `fire_ball`, `fire_comet`, `ice_shard`, `ice_arrow`, `electro_field`, `cannon_shot`, `poison_orb`, and `acid_orb`.

### [v0.0.6] — Entity Editor
* Added **Entity Editor** to Developer Mode (`F2`) with breadcrumb navigation and RMB camera panning.
* Added the **Hero** accordion with sliders and numeric inputs to adjust height, width, max HP, max mana, and movement speed in real time.
* Added persistence of hero configuration (`o_heroConfig`) to `map.json` and dynamic display of mana and updated hero stats in the selection panel.

### [v0.0.5] — Per-Object Inspector
* Added per-object selection in the Object Editor (Trees, Rocks, Towers, Camps, Bases, Grass) with a bright blue highlight and base ring.
* Added a left-side inspector panel to adjust height and width individually for the selected object, overriding global category settings.
* Added yellow black-bordered indicator spheres above objects that have personal settings.
* Added a **Reset Settings** button with a confirmation dialog (Confirm / Cancel) to restore category defaults and remove the indicator sphere.
* Fixed page reload after saving in the Object Editor to reopen the Object Editor directly.

### [v0.0.4] — Developer Mode & Object Editor
* Added Developer Mode (`F2`) with a top banner and a root menu to switch between **Map Editor** and **Object Editor**, plus breadcrumb navigation (`Back -> ...`).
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
* [x] Collisions and obstacle-avoidance pathfinding.
* [x] Built-in dev map editor (place/move/save map objects to JSON).
* [ ] Auto-casting spellbook combat system and creeps/mobs.
