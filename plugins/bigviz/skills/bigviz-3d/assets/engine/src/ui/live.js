// Live picture card: a second camera of the scene in a small window, with a picker for the
// viewpoint and a button that takes the main view there.

import * as THREE from 'three'
import { h } from './dom.js'
import { card, iconBtn } from './blocks.js'

const FPS = { low: 2, medium: 8, high: 12 }

export class LiveView {
  constructor(engine) {
    this.E = engine
    this.shots = engine.shots.filter((s) => s.dock !== false && s.type !== 'walk')
    this.cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 2000)
    this.canvas = h('canvas.live__cv', { width: 432, height: 243, role: 'img', 'aria-label': '实时画面' })
    this.ctx = this.canvas.getContext('2d')
    this.msg = h('p.live__msg', { text: '这个机位暂时没有画面' })
    this.msg.hidden = true
    this.sel = h('select.select', { 'aria-label': '选择机位' }, ...this.shots.map((s, i) => h('option', { value: i, text: s.name })))
    // the pack names its best viewpoint (`live: '<shot id>'`), otherwise the first one that moves along
    const first = this.shots.find((s) => s.id === engine.scene.live) || this.shots.find((s) => s.type === 'follow' || s.type === 'ride')
    this.sel.value = String(Math.max(0, this.shots.indexOf(first)))
    this.sel.addEventListener('change', () => { this.t = 0; this.wait = 0 })
    const big = iconBtn('full', '把主画面切到这个机位', () => { const s = this.shot; if (s && engine.shotAvailable(s)) { engine.director.stopAuto(); engine.camera.play(s) } })
    Object.assign(this, card('live', '实时画面', { extra: h('span.live__bar', {}, this.sel, big) }, h('div.live', {}, this.canvas, this.msg)))
    this.t = 0
    this.wait = 0
    engine.bus.on('frame.before', (dt) => this._frame(dt))
  }

  get shot() {
    return this.shots[+this.sel.value]
  }

  tick() {
    const s = this.shot
    this.msg.hidden = !s || this.E.shotAvailable(s)
  }

  /** draws just before the main picture, which then covers the corner used here */
  _frame(dt) {
    const E = this.E
    this.t += dt
    this.wait -= dt
    const s = this.shot
    if (this.wait > 0 || !s || this.failed || E.recorder.recording || !this._seen() || E.host.classList.contains('immersive')) return
    this.wait = 1 / (FPS[E.stage.quality] || 4)
    if (!E.shotAvailable(s)) return
    const pose = E.camera.evalShot(s, s.dur ? this.t % s.dur : this.t)
    this.cam.fov = pose.fov
    this.cam.position.copy(pose.pos)
    this.cam.lookAt(pose.look)
    this.cam.updateProjectionMatrix()
    try {
      E.scene.hooks?.view?.(E.ctx, s, this.cam.position)
      E.stage.preview(this.cam, this.ctx)
    } catch (err) {
      // the main picture matters more: give up on this card, keep the frame
      this.failed = true
      console.warn('[live] preview stopped', err)
    } finally {
      E.scene.hooks?.view?.(E.ctx, null, E.camera.camera.position)
    }
  }

  /** false while the card is switched off or sits in a closed drawer */
  _seen() {
    const c = this.canvas
    return c.checkVisibility ? c.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true }) : !!c.offsetParent
  }
}
