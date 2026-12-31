// The building under construction as something that can be entered: isolates one finished
// floor, cuts the facade towards the camera and fades scaffold and netting. ProgressSystem
// restores the normal look every frame, so all of this is a per-frame override.

import * as THREE from 'three'
import { roomAt } from './declutter.js'

const _c = new THREE.Vector3()
const _ray = new THREE.Ray()
const _m = new THREE.Matrix4()
const _hit = new THREE.Vector3()
const _floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05)
/** section-cut height (m above the isolated floor) for columns and the core */
export const CUT_H = 1.1
const NET_FADE = 0.12

export class SiteView {
  /** @param {object} engine with `building` */
  constructor(engine) {
    this.E = engine
    this.id = engine.building.id
    this.entity = engine.building.entity
    this.name = this.entity.name
    this.canStack = false
    /** false = floors come from the construction schedule */
    this.finished = false
    this.mode = 'solid'
    this.floor = -1
    /** interiors built by the twin model, one per floor */
    this.interiors = []
  }

  get rig() { return this.E.building.rig }

  /** floors whose structure is standing */
  get count() {
    return Math.min(this.rig.N, Math.floor(this.E.progress.state.floors || 0))
  }

  show(mode, floor = -1) {
    this.mode = mode
    this.floor = mode === 'floor' ? floor : -1
    if (mode !== 'solid') return
    this.rig.net.material.opacity = this._netOpacity ?? this.rig.net.material.opacity
    for (const it of this.interiors) if (it) it.group.visible = false
  }

  reset() { this.show('solid') }
  hover() {}
  floorAt() { return -1 }
  hit() { return false }

  /** key of the room or corridor under the cursor; walls and furniture don't swallow the click */
  roomAt(ray) {
    const it = this.interiors[this.floor]
    if (!it?.group.visible) return null
    it.group.updateWorldMatrix(true, false)
    _ray.copy(ray).applyMatrix4(_m.copy(it.group.matrixWorld).invert())
    return _ray.intersectPlane(_floor, _hit) ? roomAt(it.plan, _hit.x, _hit.z) : null
  }

  /** box to frame for a floor */
  frame(mode, floor) {
    const b = this.E.building
    return { cx: b.x, cy: b.y + Math.max(0, floor) * this.rig.FH, cz: b.z, W: this.rig.W, D: this.rig.D, H: 2.4 }
  }

  /** after rig.setState, before render */
  update() {
    if (this.mode !== 'floor') return
    const f = this.floor
    this._floors(f)
    this._shell(f)
    this._people(this.E.building.y + (f + 1) * this.rig.FH + 0.5)
  }

  _floors(f) {
    const r = this.rig
    // camera direction in building-local xz -> facade sides facing the camera are cut away
    r.root.updateWorldMatrix(true, false)
    r.root.worldToLocal(_c.copy(this.E.camera.camera.position))
    r.floors.forEach((F, i) => {
      const it = this.interiors[i]
      if (it) it.group.visible = i === f
      if (i > f) F.g.visible = false
      if (i !== f) return
      for (const k of ['slab', 'wet', 'forms', 'rebar', 'rail', 'interior']) F[k].visible = false
      // section cut: columns become stubs (one merged mesh, so all of them, not per side)
      F.cols.scale.y = Math.min(F.cols.scale.y, CUT_H / (r.FH - 0.3))
      r.sides.forEach((s, si) => {
        const facing = Math.sin(s.ry) * (_c.x - s.x) + Math.cos(s.ry) * (_c.z - s.z) > 0
        if (facing) { F.facade[si].visible = false; F.glass[si].visible = false }
      })
    })
  }

  /** core cut at the height of the columns; scaffold, netting, roof, deck end at the floor */
  _shell(f) {
    const r = this.rig
    r.core.scale.y = Math.min(r.core.scale.y, (f * r.FH + CUT_H) / (r.N * r.FH + 1.5))
    const sc = Math.min(r.scaffold.count / r.perFloor, f + 1)
    r.scaffold.count = sc * r.perFloor
    r.net.count = sc * r.frames.length
    this._netOpacity ??= r.net.material.opacity
    r.net.material.opacity = NET_FADE
    r.roof.visible = false
    r.lobby.visible = r.lobby.visible && f === 0
    r.deck.visible = r.deck.visible && r.deckY <= (f + 1) * r.FH + 0.5
  }

  /** people / machines standing above the isolated floor (deck crew) are hidden */
  _people(cut) {
    for (const e of this.E.world.all()) {
      if (!e.life || !e.agent || !e.object3d.visible) continue
      if ((e.agent.onDeck || e.agent.attach) && e.object3d.position.y > cut) e.object3d.visible = false
    }
  }

  dispose() {}
}
