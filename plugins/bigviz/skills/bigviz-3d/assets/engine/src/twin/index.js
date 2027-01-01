// Digital twin layer: model (entity tree) + device registry + store (bindings / alarms)
// + adapter (mock / ws / mqtt) + markers + interior. Scenes opt in with `scene.twin`:
//   { adapter, prefix, zones, interior, bindings, devices }  (see scenes/construction/devices.js)
// Engine.load() creates it after the world is built; Engine.step() calls update() before render.

import * as THREE from 'three'
import { TwinModel } from './model.js'
import { DeviceRegistry, DEVICE_TYPES } from './devices.js'
import { TwinStore } from './bindings.js'
import { createAdapter } from './adapters/index.js'
import { DeviceMarkers } from './markers.js'
import { InteriorController } from './indoors.js'
import { SiteView } from './site-view.js'
import { BuildingView } from '../indoor/view.js'
import { gadgetsFor } from '../indoor/gadgets.js'
import { findSignal, readSignal, readQueue, signalPos } from './signals.js'
import { cyclePick } from './declutter.js'
import { AlarmHistory, hhmm, wallTime } from './history.js'

export { DEVICE_TYPES }

/** stands for the twin node under the cursor when that is not an object of its own */
const _proxy = new THREE.Object3D()

export class Twin {
  /** @param {object} engine  @param {object} cfg scene.twin  @param {{ adapter?: object }} opts runtime overrides */
  constructor(engine, cfg = {}, opts = {}) {
    this.E = engine
    this.cfg = cfg
    const views = new Map()
    if (engine.building) views.set(engine.building.id, new SiteView(engine))
    for (const e of engine.world.all()) {
      if (!e.indoor) continue
      // a wrong floor plan costs the way in, not the scene
      try { views.set(e.id, new BuildingView(engine, e)) } catch (err) { console.warn(`[twin] "${e.id}" cannot be entered: ${err.message}`) }
    }
    this.model = new TwinModel(engine, cfg, views)
    if (engine.building) views.get(engine.building.id).interiors = this.model.interiors
    this.registry = new DeviceRegistry()
    for (const spec of cfg.devices || []) {
      try { this.registry.add(spec) } catch (err) { console.warn('[twin]', err.message) }
    }
    for (const d of this.registry.all()) {
      if (d.attachTo && !this.model.get(d.attachTo) && d.meta.signal == null) console.warn(`[twin] device "${d.id}" attaches to unknown node "${d.attachTo}"`)
    }
    const prefix = cfg.prefix || 'site'
    const acfg = opts.adapter ?? cfg.adapter ?? { type: 'mock' }
    this.adapter = acfg === false ? null : typeof acfg.subscribe === 'function' ? acfg : createAdapter({ prefix, ...acfg }, { devices: this.registry.all(), live: (d, k) => this._live(d, k) })
    /** demo data lives in the time of the scene, real devices in the time of the wall clock */
    this.demo = !!this.adapter?.backfill
    this.store = new TwinStore(this.registry, { bindings: cfg.bindings, topic: `${prefix}/{device}/telemetry`, staleAfter: cfg.staleAfter ?? 0, online: this.demo, now: () => this.E.time * 1000 })
    this.selected = null
    this.listeners = new Set()
    this.interior = new InteriorController(engine, views)
    this.markers = new DeviceMarkers(this)
    let inside = false
    this.interior.onChange((I) => {
      this._gadgets()
      // led outside by a shot of the scene: the floor or room selected is no longer in sight
      const n = this.selected?.node
      if (inside && !I.active && I.view.finished && (n?.level || n?.room)) engine.picker.select(null)
      inside = I.active
      this._emit()
    })
    this.store.on('alarm', (a) => {
      a.when = this.now().text
      if (a.level === 'critical') engine.log(`${a.deviceName} ${a.propName}报警`, '⚠')
    })
    this.history = new AlarmHistory({ ...this.now(), backfill: this.demo ? (day) => this.adapter.backfill(day) : null })
    // `info` is a notice, and a warning that turns critical is still the same alarm
    this.store.on('alarm', (a) => {
      if (a.level === 'info' || a.from === 'warn') return
      // messages keep coming while a hidden tab draws no frames
      this._syncHistory()
      this.history.add(this.now().hour, a.propName)
    })
    if (this.adapter) {
      this.offs = this.store.filters().map((f) => this.adapter.subscribe(f, (p, topic) => this.store.ingest(topic, p)))
      this.adapter.connect?.().catch((err) => console.warn('[twin] adapter connect failed', err?.message || err))
    }
    engine.bus.on('timeline.jump', () => { if (this.demo) this._syncHistory(true) })
    engine.bus.on('select', (e) => this._onPick(e))
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  _emit() { this.listeners.forEach((f) => f(this)) }

  /** time that alarms are counted by @returns {{ day: number, hour: number, text: string }} */
  now() {
    if (!this.demo) return wallTime(new Date())
    const c = this.E.clock
    return { day: c.wholeDay, hour: c.flowHour, text: `第 ${c.wholeDay} 天 ${hhmm(c.flowHour)}` }
  }

  _syncHistory(jumped = false) {
    const { day, hour } = this.now()
    this.history.sync(day, hour, jumped)
  }

  /** per frame, after progress / lifecycle / agents, before render */
  update(dt) {
    if (!(dt > 0)) dt = 0
    this._syncHistory()
    this.adapter?.tick?.(dt)
    this.store.checkStale()
    this.interior.update(dt)
    this.markers.update(dt)
  }
  hostOf(d) {
    const n = d.attachTo ? this.model.get(d.attachTo) : null
    return n || (d.meta.signal != null && this._signal(d) ? this.model.root : null)
  }

  _signal(d) {
    if (d.type !== 'trafficSignal') return null
    const z = d.attachTo ? this.model.get(d.attachTo)?.pos : null
    return findSignal(this.E.world, d.meta.signal, z)
  }

  /** world position of a device marker */
  devicePos(d, node = this.hostOf(d), out = new THREE.Vector3()) {
    const sp = signalPos(this._signal(d))
    if (sp) return out.set(sp.x, (sp.y ?? 0) + d.offset[1], sp.z)
    return this.model.worldPos(node, d.offset, out)
  }

  /** values taken from the simulation instead of the mock walk (undefined = use mock) */
  _live(d, k) {
    const e = this.hostOf(d)?.entity
    const a = e?.agent
    switch (d.type) {
      case 'hoistMonitor':
        if (!a) return undefined
        if (k === 'height') return Math.round((a.cageY || 0) * 10) / 10
        if (k === 'speed' && a.cageState !== 'moving') return 0
        return undefined
      case 'vehicleGps':
        if (k === 'speed' && a) return e.active && !a.hidden ? Math.round(a.speed * 22) / 10 : 0
        return undefined
      case 'trafficSignal': {
        const sig = this._signal(d)
        if (!sig) return undefined
        return k === 'state' ? readSignal(sig) : k === 'queue' ? readQueue(sig) : undefined
      }
    }
    return undefined
  }

  /** a demo floor gets the devices its rooms would have, for as long as it is open */
  _gadgets() {
    const I = this.interior
    const node = this.demo && this.adapter.addDevice && I.active && I.mode === 'floor' && I.view.finished ? this.model.get(`${I.view.id}.F${I.floor + 1}`) : null
    if (node === this.gadgetFloor) return
    this.gadgetFloor = node
    const old = this.gadgets || []
    this.gadgets = node ? gadgetsFor(node.id, node.level.plan, (id) => this.registry.on(id)).map((s) => this._addLocal(s)) : []
    for (const d of old) this._dropLocal(d)
  }

  _addLocal(spec) {
    const d = this.registry.add(spec)
    this.store.track(d.id)
    this.adapter.addDevice(d)
    this.markers.add(d)
    return d
  }

  _dropLocal(d) {
    if (this.selected?.device === d) this._setSel(null)
    this.markers.remove(d.id)
    this.adapter.removeDevice(d.id)
    this.store.forget(d.id)
    this.registry.remove(d.id)
  }

  // ---- selection / navigation
  _onPick(e) {
    const hit = this.E.picker.lastHit
    let sel = null
    if (hit?.userData.twinDevice) sel = { device: this.registry.get(hit.userData.twinDevice) }
    else if (hit) { const n = this.model.resolveHit(hit); if (n) sel = { node: n } }
    else if (e) { const n = this.model.get(e.id); if (n) sel = { node: n } }
    // a click next to everything keeps the open floor or building selected
    if (!sel && this.interior.active) sel = this._here()
    const node = sel?.node
    if (hit && node && this._step(node)) return
    this._setSel(sel)
  }

  /** selection for the open floor or building; construction floors are only selected by hand */
  _here() {
    const I = this.interior
    if (!I.view.finished) return null
    return { node: this.model.get(I.mode === 'floor' ? `${I.view.id}.F${I.floor + 1}` : I.view.id) }
  }

  /** a click leads one level further in: building -> its floors -> a floor -> a room */
  _step(node) {
    const I = this.interior
    // walking about or watching a storyboard: a click only selects
    if (this.E.camera.mode === 'walk' || this.E.director.playing) return false
    const { building, floor } = this.model.floorOf(node)
    if (!building?.view) return false
    const here = I.active && I.view === building.view
    if (node === building) { if (here) this._setSel(this._here()); else this.open(node.id) } else if (here && node === floor) this.open(node.id)
    else {
      this._setSel({ node })
      if (node.room?.kind === 'room') I.enter(I.floor, { focus: this.model.worldPos(node) })
    }
    return true
  }

  /** go into a building (floors apart) or one of its floors, and select it @returns {boolean} */
  open(ref) {
    const node = this.model.find(ref)
    const { building, floor } = this.model.floorOf(node)
    if (!building) return false
    const I = this.interior
    this.E.director.stopAuto()
    const ok = floor ? I.enter(floor.floor, { building: building.id }) : I.stack(building.id) || I.enter(undefined, { building: building.id })
    if (ok) this._setSel(this._here())
    return ok
  }

  /** a name on the open building was clicked */
  enterPlace(id) {
    const node = this.model.get(id)
    if (node?.level) return this.open(id)
    this._setSel({ node })
    return this.flyTo(id)
  }

  /** Escape: room -> floor -> floors apart -> outside */
  back() {
    const I = this.interior
    const sel = this.selected
    const n = sel?.device ? this.hostOf(sel.device) : sel?.node
    if (n?.room && I.view.finished && I.mode === 'floor') I.enter(I.floor)
    else I.back()
    if (I.active) this._setSel(this._here())
    else this.E.picker.select(null)
  }

  /** one floor up or down */
  step(d) {
    this.interior.step(d)
    this._setSel(this._here())
  }

  /** back to the view from outside */
  leave() {
    this.interior.exit()
    this.E.picker.select(null)
  }

  /** select a device id or node id / path (null clears) */
  select(ref) {
    if (!ref) return this._setSel(null)
    const d = this.registry.get(ref)
    if (d) return this._setSel({ device: d })
    const n = this.model.find(ref)
    this._setSel(n ? { node: n } : null)
  }

  _setSel(sel) {
    this.selected = sel
    this.markers.selected = sel?.device?.id || null
    this._emit()
  }

  /** fly the camera to a device / node; indoor targets enter their floor */
  flyTo(ref) {
    const d = this.registry.get(ref)
    const node = d ? this.hostOf(d) : this.model.find(ref)
    if (!node) return false
    const pos = d ? this.devicePos(d, node) : this.model.worldPos(node)
    const { building, floor } = this.model.floorOf(node)
    if (floor && floor.floor < this.interior.builtFloors(building.id)) {
      return this.interior.enter(floor.floor, { building: building.id, focus: node.kind === 'floor' ? null : pos })
    }
    if (this.interior.active) this.interior.exit({ fly: false })
    const e = node.entity
    const C = this.E.camera
    if (e?.agent && node.kind !== 'zone') C.follow(e, e.kind === 'walker' ? 12 : 24)
    else if (node.view && !d) this.interior.look(node.id)
    else C.focus(pos, node.kind === 'building' ? 70 : 24)
    return true
  }

  /** devices on a node and all its descendants */
  devicesOn(node) {
    return node ? this.registry.on(this.model.subtreeIds(node)) : []
  }

  /** usable by automation: hook a picker so markers are clicked before scene geometry */
  pickMarker(ray) {
    // overlapping markers: unoccluded before ghosted, then nearest; clicking the current
    // selection again cycles to the next marker under the cursor
    const M = this.markers
    const hits = ray.intersectObjects(M.pickables(), false)
    if (hits.length) {
      const occ = (h) => (M.items.get(h.object.userData.twinDevice)?.occluded ? 1 : 0)
      hits.sort((a, b) => occ(a) - occ(b) || a.distance - b.distance)
      const ids = [...new Set(hits.map((x) => x.object.userData.twinDevice))]
      const id = cyclePick(ids, M.selected)
      const d = this.registry.get(id)
      return { object: M.items.get(id).icon, entity: this.hostOf(d)?.entity || null }
    }
    return this.interior.active ? this._pickInside(ray.ray) : null
  }

  /** floors of a stack, rooms of an opened floor: found by arithmetic, not by their geometry */
  _pickInside(ray) {
    const { view, mode, floor } = this.interior
    const i = mode === 'stack' ? view.floorAt(ray) : floor
    const room = mode === 'floor' ? view.roomAt(ray) : null
    let id = null
    if (room) id = `${view.id}.F${i + 1}.${room.key}`
    else if (mode === 'stack' && i >= 0) id = `${view.id}.F${i + 1}`
    else if (view.hit(ray)) id = view.id
    if (!this.model.get(id)) return null
    _proxy.userData.twinId = id
    return { object: _proxy, entity: view.entity }
  }

  dispose() {
    this.interior.dispose()
    this.offs?.forEach((f) => f())
    this.adapter?.close?.()
    this.markers.dispose()
  }
}