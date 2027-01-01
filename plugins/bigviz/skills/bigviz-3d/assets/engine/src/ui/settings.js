// Settings popup under the tool buttons: picture quality, what is drawn over the scene, which
// cards are shown, letterbox, frame rate.

import { h } from './dom.js'
import { chips } from './blocks.js'

const QUALITY = [['自动', 'auto'], ['高', 'high'], ['中', 'medium'], ['低', 'low']]

export class Settings {
  /** @param {object} hud provides cards, labels, letterbox() */
  constructor(engine, hud) {
    this.E = engine
    this.hud = hud
    this.checks = []
    const T = engine.twin
    this.quality = chips(QUALITY, (v) => this._quality(v), '画质')
    const show = [
      this._check('人物气泡', () => hud.labels.bubbles, (on) => { hud.labels.bubbles = on }),
      T && this._check('设备图标 (M)', () => T.markers.enabled, (on) => { T.markers.enabled = on }),
      T && this._check('显示全部图标 (N)', () => T.markers.showAll, (on) => { T.markers.showAll = on }),
      this._check('电影遮幅 (L)', () => engine.host.classList.contains('letterboxed'), (on) => hud.letterbox(on)),
      !engine.stage.style.sky && this._check('移轴微缩', () => engine.stage.tilt.enabled, (on) => engine.stage.setTilt({ enabled: on }))
    ].filter(Boolean)
    const cards = hud.cards.map((c) => this._check(c.title, () => !c.off, (on) => { c.off = !on; hud.layout() }))
    this.stats = h('p.set__stats')
    this.el = h('div.pop.pop--set', { 'aria-label': '画面与面板设置' },
      h('div.field', {}, h('label', { text: '画质' }), this.quality.el),
      h('div.field', {}, h('label', { text: '画面' }), h('div.checks', {}, ...show)),
      h('div.field', {}, h('label', { text: '面板' }), h('div.checks', {}, ...cards)),
      this.stats)
  }

  _check(name, get, set) {
    const box = h('input', { type: 'checkbox', onchange: () => { set(box.checked); this.sync() } })
    this.checks.push({ box, get })
    return h('label.check', {}, box, name)
  }

  _quality(v) {
    const p = this.E.perf
    p.auto = v === 'auto'
    if (!p.auto) this.E.stage.setQuality(v)
    this.sync()
  }

  sync() {
    const E = this.E
    this.quality.mark(E.perf.auto ? 'auto' : E.stage.quality)
    for (const c of this.checks) c.box.checked = !!c.get()
    if (this.el.hidden) return
    const s = E.perf.stats()
    this.stats.textContent = `每秒 ${s.fps} 帧，平均 ${s.avg}，最低 ${s.min}`
  }
}
