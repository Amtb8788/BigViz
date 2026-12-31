// Going into buildings: which one is open, how (floors lifted apart or one floor cut open),
// the camera for it and the way back. The views do the drawing: SiteView for the building
// under construction, BuildingView (src/indoor/) for finished ones.

import * as THREE from 'three'
import { framePlate } from './interior.js'
import { segBoxHit } from './declutter.js'
import { Warmup } from '../indoor/warm.js'

const FOV = 40
/** what may stand on a roof (fin screens, plant), m */
const CROWN = 8
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _inv = new THREE.Matrix4()
const _c = new THREE.Vector3()
const PI = Math.PI
/** headings to try, nearest first: the four diagonals and a little to either side of each */
const TURNS = [0, 1, -1, 2].flatMap((q) => [0, 0.3, -0.3].map((d) => (q * PI) / 2 + d))
const CORNERS = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]

export class InteriorController {
  /** @param {object} engine @param {Map<string, object>} views by entity id, the main building first */
  constructor(engine, views) {
    this.E = engine
    this.views = views
    this.view = views.values().next().value || null
    this.active = false
    /** 'stack' | 'floor' */
    this.mode = 'floor'
    this.floor = 0
    this.listeners = new Set()
    this.hidden = new Set()
    this.warmup = new Warmup(engine, [...views.values()].filter((v) => v.finished))
    /** floor of the stack under the mouse, -1 = none */
    this.hot = -1
    this.mouse = null
    engine.scope.on(engine.canvas, 'pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) this.mouse = { clientX: e.clientX, clientY: e.clientY } })
    engine.scope.on(engine.canvas, 'pointerleave', () => { this.mouse = null; this._heat(-1) })
    // any non-twin shot (dock, director, overlay focus) leaves the interior
    engine.camera.onChange((cam) => {
      if (this.active && cam.mode !== 'free' && !cam.shot?.twin) this.exit({ fly: false })
    })
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  _emit() { this.listeners.forEach((f) => f(this)) }

  buildings() {
    return [...this.views.values()].map((v) => ({ id: v.id, name: v.name, floors: v.count }))
  }

  /** floors that can be entered */
  builtFloors(id) {
    return (id ? this.views.get(id) : this.view)?.count || 0
  }

  /**
   * Open one floor.
   * @param {number} [floor] 0-based; default = highest finished floor
   * @param {{ building?: string, fly?: boolean, focus?: THREE.Vector3|null, dist?: number }} o
   */
  enter(floor, { building, fly = true, focus = null, dist } = {}) {
    const v = building ? this.views.get(building) : this.view
    if (!v || v.count < 1) return false
    this._open(v)
    this.mode = 'floor'
    this.floor = Math.max(0, Math.min(v.count - 1, floor ?? v.count - 1))
    v.show('floor', this.floor)
    if (fly) this._fly(focus, dist)
    this._emit()
    return true
  }

  /** lift the floors of a finished building apart */
  stack(building) {
    const v = building ? this.views.get(building) : this.view
    if (!v?.canStack) return false
    this._open(v)
    this.mode = 'stack'
    v.show('stack')
    this._fly()
    this._emit()
    return true
  }

  step(d) {
    if (this.active && this.mode === 'floor') return this.enter(this.floor + d)
    return this.enter(d > 0 ? this.builtFloors() - 1 : 0)
  }

  /** one level up: floor -> floors apart -> outside */
  back() {
    if (!this.active) return
    if (this.mode === 'floor' && this.view.canStack) this.stack()
    else this.exit()
  }

  _open(v) {
    this._heat(-1)
    this._uncover()
    const C = this.E.camera
    if (!this.active) this.saved = { pos: C.camera.position.clone(), look: C.controls.target.clone(), fov: C.camera.fov, colliders: C.colliders, min: C.controls.minDistance, max: C.controls.maxDistance, top: C.targetTop }
    else if (v !== this.view) this.view.reset()
    this.active = true
    this.view = v
    C.colliders = []
    C.controls.minDistance = 4
  }

  exit({ fly = true } = {}) {
    if (!this.active) return
    this._heat(-1)
    this.active = false
    const C = this.E.camera
    const s = this.saved
    C.colliders = s.colliders
    C.controls.minDistance = s.min
    C.controls.maxDistance = s.max
    C.targetTop = s.top
    if (fly) {
      this._shot('返回室外', s.pos.toArray(), s.look.toArray(), s.fov, 1.2)
      this.view.show('solid')
    } else this.view.reset()
    this._uncover()
    this._emit()
  }

  _shot(name, pos, look, fov, blend) {
    const C = this.E.camera
    C.play({ id: 'twin.interior', name, twin: true, type: 'static', pos, look, fov }, { blend })
    C._afterBlend = true
  }

  /** elevated 3/4 shot that fits the floor (or all lifted floors); with `focus`, that point from closer */
  _fly(focus, dist = 13) {
    const C = this.E.camera
    const v = this.view
    const b = v.frame(this.mode, this.floor)
    C.targetTop = Math.max(this.saved.top, b.cy + b.H)
    const name = `${v.name} ${this.mode === 'stack' ? '分层' : `${this.floor + 1} 层`}`
    if (focus) {
      const dir = this._heading()
      return this._shot(name, [focus.x + dir.x * dist, focus.y + dist * 0.85, focus.z + dir.z * dist], focus.toArray(), FOV, 1.1)
    }
    const fr = this._frame(v, b, this.mode === 'stack' ? { el: 0.36, lift: 0.5 } : { el: 0.82, lift: 0.3 })
    C.controls.maxDistance = Math.max(this.saved.max, fr.dist * 1.3)
    this._shot(name, fr.pos, fr.look, FOV, 1.3)
  }

  /** look at a building from outside, from a side where nothing stands in front of it */
  look(id) {
    const v = this.views.get(id)
    const C = this.E.camera
    const b = v.frame('solid')
    C.targetTop = Math.max(C.targetTop, b.H)
    const fr = this._frame(v, b, { el: 0.36, lift: 0.5 })
    C.play({ id: 'focus', name: v.name, type: 'static', pos: fr.pos, look: fr.look, fov: FOV }, { blend: 1.3 })
    C._afterBlend = true
  }

  /** level direction from the point looked at to the camera */
  _heading() {
    const C = this.E.camera
    const dir = _a.copy(C.camera.position).sub(C.controls.target).setY(0)
    if (dir.lengthSq() < 1e-3) dir.set(0.6, 0, 1)
    return dir.normalize()
  }

  /** camera near a diagonal (two facades show): the one with the least in the way, then the nearest */
  _frame(v, b, { el, lift }) {
    const dir = this._heading()
    const now = Math.round((Math.atan2(dir.x, dir.z) - PI / 4) / (PI / 2)) * (PI / 2) + PI / 4
    const { w, h } = this.E.stage.size
    const ui = !this.E.host.classList.contains('immersive')
    const box = { ...b, ...turned(b) }
    let best = null
    for (const turn of v.azimuth == null ? TURNS : [0]) {
      const fr = framePlate({ ...box, az: v.azimuth ?? now + turn, el, lift, fov: FOV, aspect: w / h || 16 / 9, fracX: ui ? 0.52 : 0.95, fracY: ui ? 0.8 : 0.95 })
      fr.n = 0
      for (const rays of this._between(_c.set(...fr.pos), v, box).values()) fr.n += rays
      if (!best || fr.n < best.n) best = fr
    }
    return best
  }

  /** finished buildings between a camera position and a box of building `v` -> how many sight lines each cuts */
  _between(from, v, b) {
    const out = new Map()
    for (const o of this.views.values()) {
      if (o === v || !o.finished) continue
      const box = { min: [-o.W / 2 - 1, 0, -o.D / 2 - 1], max: [o.W / 2 + 1, o.height + CROWN, o.D / 2 + 1] }
      _inv.copy(o.group.matrixWorld).invert()
      const a = _a.copy(from).applyMatrix4(_inv).toArray()
      const hit = (sx, sz, k) => segBoxHit(a, _b.set(b.cx + (sx * b.W) / 2, b.cy + b.H * k, b.cz + (sz * b.D) / 2).applyMatrix4(_inv).toArray(), box)
      const within = a.every((c, i) => c > box.min[i] && c < box.max[i])
      let rays = within ? CORNERS.length * 2 : 0
      if (!within) for (const [sx, sz] of CORNERS) rays += hit(sx, sz, 0.1) + hit(sx, sz, 0.9)
      if (rays) out.set(o, rays)
    }
    return out
  }

  /** per frame, after progress / lifecycle, before render */
  update(dt = 0) {
    this.warmup.update()
    for (const v of this.views.values()) if (v.mode !== 'solid') v.update(dt, this.E.time)
    this._hover()
    if (!this.active) return
    const n = this.view.count
    if (n < 1) return this.exit()
    if (this.mode === 'floor' && this.floor > n - 1) this.enter(n - 1, { fly: false })
    this._cover()
  }

  /** the floor under the mouse lights up; whatever can be opened shows a hand */
  _hover() {
    const m = this.mouse
    if (!m) return
    const { ray } = this.E.picker.rayAt(m)
    const stack = this.active && this.mode === 'stack'
    this._heat(stack ? this.view.floorAt(ray) : -1)
    let hand = this.hot >= 0
    if (!this.active && this.E.camera.mode !== 'walk') for (const v of this.views.values()) hand ||= v.finished && v.hit(ray)
    else if (!stack) hand = !!this.view.roomAt(ray)
    this.E.canvas.style.cursor = hand ? 'pointer' : ''
  }

  _heat(i) {
    if (i === this.hot) return
    this.hot = i
    this.view.hover(i)
  }

  /** other buildings between the camera and the open one step aside */
  _cover() {
    const b = this.view.frame(this.mode, this.floor)
    const inWay = this._between(this.E.camera.camera.position, this.view, { ...b, ...turned(b) })
    for (const v of this.hidden) if (!inWay.has(v)) { v.entity.object3d.visible = true; this.hidden.delete(v) }
    for (const v of inWay.keys()) { v.entity.object3d.visible = false; this.hidden.add(v) }
  }

  _uncover() {
    for (const v of this.hidden) v.entity.object3d.visible = true
    this.hidden.clear()
  }

  dispose() {
    this.warmup.dispose()
    for (const v of this.views.values()) v.dispose()
  }
}

/** plate size along the world axes (buildings stand square to them) */
const turned = ({ W, D, yaw = 0 }) => (Math.abs(Math.sin(yaw)) > 0.5 ? { W: D, D: W } : { W, D })
