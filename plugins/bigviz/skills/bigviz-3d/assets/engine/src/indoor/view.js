// A finished building that can be taken apart: whole, as a stack of lifted floors, or cut open
// at one floor. The outside stays the scene's own model; clip planes hide what is above the
// cut, the floors themselves are built the first time they are looked at.

import * as THREE from 'three'
import { cloneMaterial } from '../render/patch.js'
import { openFloor, stackFloor, SIDES, SLAB } from './shell.js'
import { castsShadow } from './batch.js'
import { roomLight } from './mats.js'
import { Crew } from './crew.js'
import { ease, liftOf, floorOnRay, boxHit, gapFor } from './explode.js'
import { levelsOf, roofOf } from './levels.js'
import { placeAt } from './plan.js'

const SECONDS = 0.9
/** opened floors kept ready for coming back */
const KEEP = 3
const _m = new THREE.Matrix4()
const _r = new THREE.Ray()
const _v = new THREE.Vector3()
const _side = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

const meshOf = (p) => {
  const m = new THREE.Mesh(p.geometry, p.material)
  m.castShadow = castsShadow(p.key)
  m.receiveShadow = true
  if (p.material.transparent) m.renderOrder = 4
  return m
}

export class BuildingView {
  /** @param {object} engine @param {object} entity with `indoor` (use of the floors) and `rig.levels` */
  constructor(engine, entity) {
    const indoor = entity.indoor
    this.E = engine
    this.entity = entity
    this.indoor = indoor
    this.id = entity.id
    this.name = entity.name
    this.levels = levelsOf(entity.rig, indoor)
    this.finished = true
    /** side to look from when the surroundings leave only one (radians, 0 = from +z) */
    this.azimuth = indoor.azimuth
    this.canStack = this.levels.length > 1
    /** people of the scene who happen to be inside: they give way to the crew of the floor */
    this.away = new Set()
    this.W = entity.rig.W
    this.D = entity.rig.D
    this.podium = !!entity.rig.levels.podium
    this.mode = 'solid'
    this.floor = -1
    this.k = 0
    this.goal = 0
    const o = entity.object3d
    o.updateWorldMatrix(true, false)
    this.origin = o.getWorldPosition(new THREE.Vector3())
    this.yaw = o.rotation.y
    this.group = new THREE.Group()
    this.group.name = `indoor.${this.id}`
    this.group.position.copy(this.origin)
    this.group.rotation.y = this.yaw
    engine.stage.root.add(this.group)
    /** one node per floor: carries its devices, its geometry and its people */
    this.anchors = this.levels.map((l) => {
      const a = new THREE.Group()
      a.position.y = l.y
      a.visible = false
      this.group.add(a)
      return a
    })
    this.group.updateMatrixWorld(true)
    this.low = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)
    this.high = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    /** the materials the model came with, by mesh (not in userData: clone() would serialise them) */
    this.whole = new Map()
    this.copies = new Map()
    this.open = new Map()
  }

  get count() { return this.levels.length }
  get height() { return roofOf(this.levels) }

  /** 'solid' | 'stack' | 'floor' (with the floor index) */
  show(mode, floor = -1) {
    const was = this.mode
    if (mode === 'solid' && was === 'stack' && this.k > 0) { this.goal = 0; return }
    this.mode = mode
    this.floor = mode === 'floor' ? floor : -1
    if (mode === 'stack') {
      this._buildStack()
      this.k = was === 'floor' ? 1 : this.k
      this.goal = 1
    } else this.k = this.goal = 0
    if (mode === 'floor') this._openFloor(floor)
    this._apply()
  }

  /** take everything off the picture at once (another view takes over) */
  reset() {
    this.k = this.goal = 0
    this.show('solid')
  }

  // ---- building parts
  /** the scene's model with other materials: clipped below or above a plane */
  _clip(on) {
    this.E.stage.renderer.localClippingEnabled ||= on
    this.entity.object3d.traverse((m) => {
      if (!m.isMesh && !m.isPoints) return
      if (!this.whole.has(m)) this.whole.set(m, m.material)
      const whole = this.whole.get(m)
      m.material = on ? this._copy(whole, this.low) : whole
    })
  }

  _copy(material, plane) {
    if (Array.isArray(material)) return material.map((m) => this._copy(m, plane))
    let pair = this.copies.get(material)
    if (!pair) this.copies.set(material, (pair = new Map()))
    if (!pair.has(plane)) {
      const c = cloneMaterial(material)
      c.clippingPlanes = [plane]
      c.clipShadows = true
      pair.set(plane, c)
    }
    return pair.get(plane)
  }

  /** clipped materials of the building with the geometry they are used on */
  *cuts() {
    const seen = new Set()
    const meshes = []
    this.entity.object3d.traverse((m) => { if (m.isMesh || m.isPoints) meshes.push(m) })
    for (const m of meshes) for (const plane of [this.low, this.high]) for (const material of [this._copy(this.whole.get(m) || m.material, plane)].flat()) {
      if (seen.has(material)) continue
      seen.add(material)
      yield { geometry: m.geometry, material, like: m }
    }
  }

  _roof() {
    if (this.roof) return
    const from = []
    this.entity.object3d.traverse((m) => from.push(this.whole.get(m) || m.material))
    const o = this.entity.object3d.clone()
    o.position.set(0, 0, 0)
    o.rotation.set(0, 0, 0)
    let i = 0
    o.traverse((m) => {
      const whole = from[i++]
      m.userData = {}
      if (m.isMesh || m.isPoints) m.material = this._copy(whole, this.high)
    })
    o.visible = true
    this.roof = new THREE.Group()
    this.roof.add(o)
    this.group.add(this.roof)
  }

  /** floors with the same plan share their geometry: one instanced mesh per material */
  _buildStack() {
    if (this.stack) return
    this._roof()
    this.stack = new THREE.Group()
    this.group.add(this.stack)
    this.runs = []
    const kinds = new Map()
    for (const l of this.levels) {
      if (l.index === 0 && this.podium) continue
      const key = `${l.plan.key}:${l.h}`
      if (!kinds.has(key)) kinds.set(key, [])
      kinds.get(key).push(l)
    }
    for (const list of kinds.values()) {
      const parts = stackFloor(list[0].plan, { h: list[0].h, look: this.indoor.look || {}, seed: this._seed(list[0]) })
      for (const p of parts) {
        const m = new THREE.InstancedMesh(p.geometry, p.material, list.length)
        m.frustumCulled = false
        m.castShadow = castsShadow(p.key)
        m.receiveShadow = true
        if (p.material.transparent) m.renderOrder = 4
        this.stack.add(m)
        this.runs.push({ mesh: m, levels: list })
      }
    }
    this.mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(this.W + 0.7, 1, this.D + 0.7)), new THREE.LineBasicMaterial({ color: '#7fe6ff', toneMapped: false, fog: false }))
    this.mark.visible = false
    this.stack.add(this.mark)
  }

  /** same plan, same furniture: the floor looks in the stack as it does opened */
  _seed(level) {
    return [...level.plan.key].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
  }

  _openFloor(i) {
    let f = this.open.get(i)
    if (f) this.open.delete(i)
    else {
      const l = this.levels[i]
      const seed = this._seed(l)
      const made = openFloor(l.plan, { h: l.h, look: this.indoor.look || {}, seed })
      const group = new THREE.Group()
      for (const p of made.parts) group.add(meshOf(p))
      const sides = made.sides.map((s) => {
        const pair = { full: new THREE.Group(), cut: new THREE.Group() }
        for (const k of ['full', 'cut']) { for (const p of s[k]) pair[k].add(meshOf(p)); group.add(pair[k]) }
        return pair
      })
      const crew = new Crew(group, made.seats, l.plan, { seed: seed + i, worker: this.indoor.crew === 'worker' })
      f = { group, sides, crew }
      this.anchors[i].add(group)
    }
    this.open.set(i, f) // most recent last
    for (const [k, old] of this.open) {
      if (this.open.size <= KEEP) break
      this._closeFloor(k, old)
    }
  }

  _closeFloor(i, f) {
    f.crew.dispose()
    f.group.removeFromParent()
    f.group.traverse((m) => { if (m.isMesh) m.geometry.dispose() })
    this.open.delete(i)
  }

  _apply() {
    const { mode, floor } = this
    this._clip(mode !== 'solid')
    if (mode === 'solid') for (const e of [...this.away]) this._return(e)
    // the ground floor of a stack is the real one when the building stands on an open lobby
    this.entity.object3d.visible = mode === 'solid' || (mode === 'stack' ? this.podium : floor > 0)
    if (this.stack) this.stack.visible = this.roof.visible = mode === 'stack'
    this.anchors.forEach((a, i) => { a.visible = mode === 'stack' || i === floor })
    for (const [i, f] of this.open) f.group.visible = mode === 'floor' && i === floor
    this._place()
  }

  /** put floors, roof and clip planes where the current progress wants them */
  _place() {
    const e = ease(this.k)
    const n = this.count
    this.anchors.forEach((a, i) => { a.position.y = this.levels[i].y + (this.mode === 'stack' ? liftOf(i, n, e) : 0) })
    const cut = this.mode === 'floor' ? this.levels[this.floor].y : this.podium && n > 1 ? this.levels[1].y : 0
    this.low.constant = this.origin.y + cut - SLAB
    if (this.mode === 'stack') {
      const lift = liftOf(n, n, e)
      this.roof.position.y = lift
      this.high.constant = -(this.origin.y + this.height - 0.06 + lift)
      for (const { mesh, levels } of this.runs) {
        levels.forEach((l, j) => mesh.setMatrixAt(j, _m.makeTranslation(0, l.y + liftOf(l.index, n, e), 0)))
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    if (this.mark?.visible) this.hover(this.hot)
    this.group.updateMatrixWorld(true)
  }

  // ---- per frame
  update(dt, time) {
    if (this.mode === 'solid') return
    // brighter after dark; a stack is small on the screen and competes with lit windows
    roomLight.value = 0.1 + this.E.env.night * (this.mode === 'stack' ? 0.95 : 0.6)
    this._tenants()
    if (this.mode === 'stack' && this.k !== this.goal) {
      const step = dt / SECONDS
      this.k = this.goal > this.k ? Math.min(1, this.k + step) : Math.max(0, this.k - step)
      this._place()
      if (this.k === 0 && this.goal === 0) { this.mode = 'solid'; return this._apply() }
    }
    // lamps and windows of the scene keep following the hour
    for (const [m, pair] of this.copies) for (const c of pair.values()) if (m.emissiveIntensity != null) c.emissiveIntensity = m.emissiveIntensity
    if (this.mode !== 'floor') return
    const f = this.open.get(this.floor)
    const c = this.group.worldToLocal(_v.copy(this.E.camera.camera.position))
    SIDES.forEach(([nx, nz], i) => {
      const facing = nx * c.x + nz * c.z > (nx ? this.W : this.D) / 2
      f.sides[i].cut.visible = facing
      f.sides[i].full.visible = !facing
    })
    f.crew.update(dt, time)
  }

  _tenants() {
    for (const e of this.E.world.all()) {
      if (!e.agent) continue
      const p = this.group.worldToLocal(_v.copy(e.object3d.position))
      const inside = Math.abs(p.x) < this.W / 2 && Math.abs(p.z) < this.D / 2 && p.y > -1 && p.y < this.height
      if (inside) { if (e.object3d.visible) this.away.add(e); e.object3d.visible = false } else if (this.away.has(e)) this._return(e)
    }
  }

  _return(e) {
    this.away.delete(e)
    // without a `life` nobody else ever switches it on again
    e.object3d.visible = e.life ? e.active !== false && !e.hiddenByAgent : true
  }

  /** outline a floor of the stack, -1 = none */
  hover(i) {
    this.hot = i
    if (!this.mark) return
    this.mark.visible = i >= 0 && this.mode === 'stack'
    if (!this.mark.visible) return
    const l = this.levels[i]
    this.mark.scale.y = l.h
    this.mark.position.y = this.anchors[i].position.y + l.h / 2 - SLAB
  }

  // ---- geometry questions
  _local(ray) {
    _r.copy(ray).applyMatrix4(_m.copy(this.group.matrixWorld).invert())
    return { o: _r.origin.toArray(), d: _r.direction.toArray() }
  }

  /** floor of the stack under the cursor */
  floorAt(ray) {
    return floorOnRay(this._local(ray), this.levels, this.W, this.D, ease(this.k))
  }

  /** room or corridor of the opened floor under the cursor */
  roomAt(ray) {
    const { o, d } = this._local(ray)
    if (d[1] > -1e-4) return null
    const t = (this.levels[this.floor].y + 0.05 - o[1]) / d[1]
    return t > 0 ? placeAt(this.levels[this.floor].plan, o[0] + d[0] * t, o[2] + d[2] * t) : null
  }

  /** does the ray meet the building at all */
  hit(ray) {
    return boxHit(this._local(ray), [-this.W / 2, 0, -this.D / 2], [this.W / 2, this.height + liftOf(this.count, this.count, ease(this.k)), this.D / 2]) != null
  }

  /** box to frame: the opened floor, or everything there is to see */
  frame(mode, floor) {
    const l = this.levels[Math.max(0, floor)]
    const { W, D } = mode === 'floor' ? l.plan : this
    const H = mode === 'floor' ? Math.min(3, l.h) : this.height + (mode === 'stack' ? gapFor(this.count) * this.count : 0)
    return { cx: this.origin.x, cy: this.origin.y + (mode === 'floor' ? l.y : 0), cz: this.origin.z, W, D, H, yaw: this.yaw }
  }

  /** names to show on the picture: { id, text, pos } (pos is reused by the next call) */
  *places(mode, floor) {
    if (mode === 'stack') {
      if (this.k < 1) return
      // beside the stack, on the side that is left on the screen
      const cam = this.E.camera.camera
      const right = _side.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize()
      const ax = _v.set(1, 0, 0).applyAxisAngle(UP, this.yaw).dot(right)
      const az = _v.set(0, 0, 1).applyAxisAngle(UP, this.yaw).dot(right)
      const reach = (Math.abs(ax) * this.W + Math.abs(az) * this.D) / 2
      for (const l of this.levels) {
        this.anchors[l.index].getWorldPosition(_v)
        _v.y += l.h * 0.4
        yield { id: `${this.id}.F${l.index + 1}`, text: `${l.index + 1}F ${l.title}`, pos: _v.addScaledVector(right, -reach) }
      }
      return
    }
    for (const r of this.levels[floor].plan.rooms) {
      if (!r.no && r.type !== 'lifts') continue
      _v.set(r.x, this.levels[floor].y + 2.1, r.z)
      yield { id: `${this.id}.F${floor + 1}.${r.key}`, text: r.name, pos: this.group.localToWorld(_v) }
    }
  }

  dispose() {
    for (const [i, f] of [...this.open]) this._closeFloor(i, f)
    this._clip(false)
    this.entity.object3d.visible = true
    for (const pair of this.copies.values()) for (const c of pair.values()) c.dispose()
    this.copies.clear()
  }
}
