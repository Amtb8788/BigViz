// The first building opened would freeze the picture for seconds while the graphics driver
// compiles its materials. So they are made and compiled ahead: one small step per frame after
// the scene has started, on boxes that are never drawn.

import * as THREE from 'three'
import { indoorMat, INDOOR_KEYS } from './mats.js'
import { figure, releaseFigures } from './crew.js'

export class Warmup {
  /** @param {object} engine @param {import('./view.js').BuildingView[]} views finished buildings */
  constructor(engine, views) {
    this.E = engine
    this.wait = 30 // frames: let the scene itself settle first
    this.quality = null
    this.steps = views.length ? [...INDOOR_KEYS.map((k) => () => this._add(indoorMat(k))), () => this._people(), ...views.map((v) => () => this._copies(v))] : []
    if (!this.steps.length) return
    this.box = new THREE.BoxGeometry(0.1, 0.1, 0.1)
    this.box.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.box.attributes.position.count * 3).fill(1), 3))
    this.probe = new THREE.Group()
    this.probe.name = 'indoor.warmup'
    this.probe.visible = false
    this.cuts = new THREE.Group()
    this.probe.add(this.cuts)
    engine.stage.scene.add(this.probe)
  }

  /** both ways a floor is drawn: once when opened, instanced in a stack */
  _add(material) {
    for (const m of [new THREE.Mesh(this.box, material), new THREE.InstancedMesh(this.box, material, 1)]) {
      m.receiveShadow = true
      this.probe.add(m)
    }
  }

  _people() {
    this.probe.add(...[false, true].map((worker) => figure({ worker, seed: 1 }).object))
  }

  /** the clipped copies are compiled on the building's own geometry */
  _copies(view) {
    for (const { geometry, material, like } of view.cuts()) {
      const m = like.isPoints ? new THREE.Points(geometry, material) : new THREE.Mesh(geometry, material)
      m.receiveShadow = like.receiveShadow
      this.cuts.add(m)
    }
  }

  /** once per frame */
  update() {
    if (!this.probe || this.wait-- > 0) return
    if (this.steps.length) return this.steps.shift()()
    // another quality tier draws with other programs
    const { stage } = this.E
    if (this.quality === stage.quality) return
    this.quality = stage.quality
    this.probe.remove(this.cuts)
    stage.precompile(this.probe)
    stage.precompile(this.cuts, { clipped: true })
    this.probe.add(this.cuts)
  }

  /** the probe stays in the scene: Stage.dispose() releases the shared materials through it */
  dispose() {
    releaseFigures()
  }
}
