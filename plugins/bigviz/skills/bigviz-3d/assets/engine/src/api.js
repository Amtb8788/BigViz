// Automation API over a running engine (stable: documented in references/automation.md).
// The standalone page exposes it as window.__diorama; mount() returns it to embedding apps.

import { SCENES } from './scenes/index.js'

/** twin automation: devices / alarms / values, inject telemetry, select, enter floors */
function twinApi(E) {
  const T = E.twin
  if (!T) return null
  return {
    devices: () => T.registry.all().map((d) => ({ id: d.id, type: d.type, name: d.name, attachTo: d.attachTo, level: T.store.level(d.id), values: { ...(T.store.get(d.id)?.values || {}) } })),
    nodes: (kind) => [...T.model.nodes.values()].filter((n) => !kind || n.kind === kind).map((n) => ({ id: n.id, path: n.path, kind: n.kind, name: n.name })),
    alarms: () => T.store.alarms(),
    history: (id, prop) => T.store.history(id, prop),
    ingest: (topic, payload) => T.store.ingest(topic, payload),
    set: (id, values) => T.store.set(id, values),
    trigger: (id, prop, level) => T.adapter?.trigger?.(id, prop, level) ?? false,
    select: (ref) => { E.picker.select(null); T.select(ref); return !!T.selected },
    flyTo: (ref) => T.flyTo(ref),
    /** buildings that can be entered: [{ id, name, floors }] */
    buildings: () => T.interior.buildings(),
    /** open a floor (1-based, default the highest); `building` = id, default the one opened last */
    enter: (floor, building) => T.interior.enter(floor == null ? undefined : floor - 1, { building }),
    /** lift the floors of a finished building apart */
    stack: (building) => T.interior.stack(building),
    exit: () => T.interior.exit(),
    /** what is open: { building, mode: 'stack' | 'floor', floor } or null */
    inside: () => (T.interior.active ? { building: T.interior.view.id, mode: T.interior.mode, floor: T.interior.mode === 'floor' ? T.interior.floor + 1 : 0 } : null),
    floor: () => (T.interior.active && T.interior.mode === 'floor' ? T.interior.floor + 1 : 0),
    markers: (on) => { if (on != null) T.markers.enabled = !!on; return T.markers.enabled },
    /** true = show every marker (no declutter / occlusion fade); no arg = query */
    markersAll: (on) => { if (on != null) T.markers.showAll = !!on; return T.markers.showAll },
    markerState: () => [...T.markers.items.values()].map((it) => ({ id: it.d.id, shown: it.shown, occluded: it.occluded, opacity: +it.opacity.toFixed(2), scale: +it.scale.toFixed(2), off: [Math.round(it.off.x), Math.round(it.off.y)] })),
    markerMode: () => T.markers.mode
  }
}

/** @param {import('./engine.js').Engine} E  @param {import('./ui/hud.js').HUD|null} hud */
export function createApi(E, hud) {
  return {
    ready: true,
    engine: E,
    host: E.host,
    scenes: Object.keys(SCENES),
    shots: () => E.shots.map((s) => ({ id: s.id, name: s.name, type: s.type, available: E.shotAvailable(s) })),
    storyboards: () => (E.scene.storyboards || []).map((b) => ({ id: b.id, name: b.name, seconds: b.segments.reduce((a, s) => a + s.t, 0) })),
    shot: (id, blend = 1.2) => { const s = E.shots.find((x) => x.id === id); if (s) E.camera.play(s, { blend }); return !!s },
    free: () => E.camera.free(),
    day: (d) => { if (d != null) E.jumpTo(d); return E.clock.day },
    hour: (h) => { E.clock.lockHour = h; return E.clock.hour },
    speed: (s) => { if (s != null) E.clock.speed = s; return E.clock.speed },
    weather: (w) => { if (w) E.weather.set(w); return E.weather.current },
    quality: (qq) => { if (qq) { E.perf.auto = qq === 'auto'; if (qq !== 'auto') E.stage.setQuality(qq) } return E.stage.quality },
    ui: (on) => E.host.classList.toggle('immersive', on === false),
    /** show / hide the title bar; no argument toggles */
    header: (on) => hud?.setHeader(on) ?? false,
    /** 'overview' | 'alarms' | 'ops': which cards the side columns show */
    topic: (id) => { if (id) hud?.setTopic(id); return hud?.topic ?? null },
    play: (id, record = false) => {
      const board = (E.scene.storyboards || []).find((b) => b.id === id)
      if (!board) return false
      if (hud) hud.playBoard(board, record)
      else E.director.play(board)
      return true
    },
    playing: () => E.director.playing,
    lastRecording: () => window.__lastRecording || null,
    stats: () => ({ ...E.perf.stats(), ...E.stats(), day: +E.clock.day.toFixed(2), hour: +E.clock.hour.toFixed(2), phase: E.building?.phase, floors: E.progress.state.floors, weather: E.weather.current, shot: E.camera.shot?.id || E.camera.mode, entities: E.world.entities.size }),
    entities: (tag) => [...E.world.all()].filter((e) => !tag || e.tags.includes(tag) || e.prefab === tag).map((e) => ({ id: e.id, name: e.name, prefab: e.prefab, active: e.active, status: e.status, plan: e.agent?.planId })),
    /** deterministic stepping for frame-by-frame capture: stop rAF loop, then step(dt) */
    pauseLoop: () => E.stop(),
    resumeLoop: () => { if (!E.running) E.start() },
    step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) E.step(dt) },
    twin: twinApi(E)
  }
}
