# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/).

## [Unreleased]

### Added
- `bigviz-3d` realistic style: scanned surfaces, photographed day / night skies, scanned people,
  a robot dog, tree groves and a varied city around the site. Everything falls back to procedural
  geometry when `public/library/` is missing. Sources and licences:
  `assets/engine/public/library/SOURCES.md`; converters in `assets/engine/tools/library/`.
- Two finished scenes: `park` (technology campus with lake, gates, garage ramps, commuters) and
  `factory` (press line, two robot weld lines, AGV loop, high-bay store, cranes, docks). Robot
  dogs patrol both, and the construction site.
- `mount(host, opts)`: embed a scene in any page or framework, with `dispose()`,
  `remount()` and cancelling through an `AbortSignal`.
- Dashboard around the 3D scene: title bar, key numbers, device and alarm cards with charts, a
  live picture from a second camera, a detail card and round bottom navigation. It scales from
  phones to video walls. `mount({ header: false })` / `?header=0` leaves out the title bar for
  pages that have their own; `view.header()` and `view.topic()` control it.
- Buildings can be entered: click a building to lift its floors apart, a floor to cut it open, a
  room to fly there, `Esc` to go back. Every floor of the 12 park buildings and the 3 factory
  buildings has rooms, furniture, people and devices that fit its use. New pack option `indoor`,
  API `twin.buildings()`, `twin.stack()`, `twin.enter(floor, building)`, `twin.inside()`.
- Pack options `live`, `paveY`, `solid`, prefabs `robotDog` and `grove`, step `escort`.

### Changed
- The dashboard replaces the old shot dock, control panel and twin panel. Every hotkey still
  works; `T` toggles the title bar.
- `npm run validate` checks every registered scene; `verify.mjs` works for scenes without a
  rising building.
- The construction scene uses the realistic look with the new materials, people and skyline.

### Fixed
- Follow cameras no longer end up behind containers.
- Real devices (WebSocket, MQTT) count as offline until their first message, alarms are counted
  by the wall clock, numbers sent as text reach their thresholds, and unusable values no longer
  stop the picture.
- Immersive mode can be left on touch screens. Keys pressed during a short film no longer steal
  the camera or the clock, and the film puts back the view it started from.
- Scenes without a building under construction no longer show construction wording.
- Leaving a scene now releases its listeners, timers and GPU memory.
- A closed WebSocket twin adapter no longer reconnects.
- Jumping the timeline puts down whatever a person was carrying.

## [0.2.0] - 2026-10-24

### Added
- Eight panel types in the 2D kit: `gauge`, `liquid`, `radar`, `funnel`, `map` (choropleth,
  markers, flylines, click-to-drill via a GeoJSON loader), `scroll-table`, `alerts`, `flip`.
  New components `LiquidFill`, `GeoMap`, `ScrollTable`, `AlertFeed`, `FlipNumber`, option
  builders in `kit/2d/charts/options.ts`, and a bilingual component gallery at `#/gallery`.
- Panel catalog (`cli/src/bigviz/catalog.py`, mirrored by the template's `catalog.ts`): one
  source for valid `panels[].type` values and a per-type visual description that mockup
  prompts now use instead of a bare "<type> chart".
- Layering test for the template kit (`cli/tests/test_template_layout.py`).
- Release workflow: pushing a `v*.*.*` tag checks the versions, runs the tests, builds the CLI
  wheel / sdist, the template and demo archives, and publishes a GitHub Release with notes
  from this file.
- 3D hero, phase 1: `src/kit/3d/` kit in the Vue template (`ThreeStage`, `CityHero`, a
  procedural digital-twin city with alert beacons and camera tour), demo route `#/city`,
  spec fields `hero.mode` / `hero.scene` / `hero.seed`, `docs/guide-3d.md`.
- `bigviz-3d` skill: three.js scene engine for animated construction sites, factories, parks,
  streets, tunnels and bridges (agents, roads and signals, progress, weather, IoT devices),
  with browser verify and video recording.
- GitHub Pages workflow that publishes the template as a live demo.
- Quick mode in the `bigviz` orchestrator: a first screen in 2–3 user turns. Studio mode
  keeps the full shoot-out / A/B / refine flow.
- Repository map and role table in both READMEs; `plugins/README.md`, `docs/README.md`.
- Chinese getting-started guide `docs/guide-getting-started.zh-CN.md`.
- Full usage guide in English and Chinese (`docs/USAGE.md`, `docs/USAGE.zh-CN.md`) and a 3D
  city showcase image; READMEs rewritten around the demo, highlights and docs map.

### Changed
- Template kit moved to `src/kit/` in three layers: `core/` (BigScreen, theme, palette, motion,
  shared types), `2d/` (`components/`, `charts/`, `catalog.ts`) and `3d/` (`components/`,
  `scenes/`). Replaces `src/screen/` and `src/screen3d/`.
  `BigVizAsset` and `AlertLevel` are defined once in `core/types`.

## [0.1.0]

### Added
- Six Agent Skills, the `bigviz` Python CLI, the Vue 3 + ECharts template, three presets and
  the `safety-points` example.
