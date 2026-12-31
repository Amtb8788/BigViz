// Dashboard around the scene: header + numbers, two card columns, detail card, bottom
// navigation, settings, labels. Also the short-film player used by the UI and the API.

import { h } from './dom.js'
import { icon } from './icons.js'
import { Popups } from './blocks.js'
import { Header } from './header.js'
import { buildCards } from './cards.js'
import { LiveView } from './live.js'
import { Detail } from './detail.js'
import { Nav } from './nav.js'
import { Settings } from './settings.js'
import { Labels } from './labels.js'
import { Levels } from './levels.js'
import { Help, bindKeys } from './keys.js'

/** topic -> card ids of the left and right column */
const LAYOUT = {
  overview: [['overview', 'types', 'handling', 'trend'], ['live', 'kinds', 'latest', 'activity']],
  alarms: [['handling', 'kinds', 'trend'], ['live', 'latest']],
  ops: [['overview', 'types', 'activity'], ['live', 'devices']]
}

export class HUD {
  /** @param {object} engine @param {HTMLElement} root @param {{ header?: boolean }} opts */
  constructor(engine, root, { header = true } = {}) {
    this.E = engine
    this.root = root
    this.topic = 'overview'
    this.pops = new Popups(engine)
    this.labels = new Labels(engine, root)
    this.cards = [...buildCards(engine, this), new LiveView(engine)]
    this.header = new Header(engine, root, this)
    this._columns()
    this.nav = new Nav(engine, root, this)
    if (engine.twin?.interior.views.size) this.levels = new Levels(engine, root)
    this.settings = new Settings(engine, this)
    this.pops.bind(this.header.setBtn, this.settings.el, () => this.settings.sync())
    root.append(this.settings.el, h('div.letterbox', { 'aria-hidden': 'true' }, h('i'), h('i')))
    this.helpBox = new Help(engine, root)
    // the only control left in immersive mode, for screens without a keyboard
    this.showBtn = h('button.btn.show-ui', { onclick: () => this.leave() }, icon('hide'), '显示界面')
    this.showBtn.hidden = true
    root.append(this.showBtn)
    this.setHeader(header)
    this.layout()
    bindKeys(engine, this)
    engine.director.onChange(() => this.sync())
    engine.camera.onChange(() => this.sync())
    engine.perf.onChange(() => this.settings.sync())
    engine.twin?.adapter?.onStatus?.(() => this.header.sync())
    engine.scope.every(500, () => this.tick())
    this.sync()
  }

  _columns() {
    this.left = h('aside.col.col--l', { 'aria-label': '左侧数据' })
    this.right = h('aside.col.col--r', { 'aria-label': '右侧数据' })
    this.detail = new Detail(this.E, this)
    // narrow containers: the columns are drawers behind these two buttons
    const drawer = (side, name, ic) => h(`button.drawer.drawer--${side}`, { 'aria-label': name, 'aria-expanded': 'false', onclick: () => this.drawer(side) }, icon(ic), h('span', { text: name }))
    this.drawers = { l: drawer('l', '数据', 'panels'), r: drawer('r', '动态', 'alert') }
    this.root.append(this.left, this.right, this.drawers.l, this.drawers.r)
  }

  /** open one drawer and close the other; opening an open one closes it */
  drawer(side) {
    for (const [s, el] of [['l', this.left], ['r', this.right]]) {
      const open = el.classList.toggle('is-open', s === side && !el.classList.contains('is-open'))
      this.drawers[s].setAttribute('aria-expanded', String(open))
    }
  }

  /** put the cards of the current topic into the columns, leaving out the ones switched off */
  layout() {
    const by = new Map(this.cards.map((c) => [c.id, c]))
    const [l, r] = LAYOUT[this.topic].map((ids) => ids.map((id) => by.get(id)).filter((c) => c && !c.off).map((c) => c.el))
    this.left.replaceChildren(...l)
    this.right.replaceChildren(this.detail.el, ...r)
    this.root.classList.toggle('no-left', !l.length)
    this.tick()
  }

  setTopic(id) {
    if (!LAYOUT[id]) return
    this.topic = id
    this.layout()
  }

  showDetail(on) {
    this.right.classList.toggle('has-detail', on)
    if (on && !this.right.classList.contains('is-open')) this.drawer('r')
  }

  /** @param {boolean} [on] omit to toggle @returns {boolean} whether the header shows now */
  setHeader(on = this.root.classList.contains('no-header')) {
    this.root.classList.toggle('no-header', !on)
    return on
  }

  /** select a device or place and fly there */
  goto(id) {
    this.E.director.stopAuto()
    this.E.picker.select(null)
    this.E.twin.select(id)
    this.E.twin.flyTo(id)
  }

  isNight() {
    const hour = this.E.clock.hour
    return hour >= 19 || hour < 6
  }

  toggleNight() {
    this.E.clock.lockHour = this.isNight() ? 12 : 21.5
    this.sync()
  }

  toggleInterior() {
    const T = this.E.twin
    const I = T.interior
    if (I.active) return T.leave()
    // go to whatever is selected, otherwise to the main building
    const node = T.selected?.node || (T.selected?.device && T.hostOf(T.selected.device))
    const { building, floor } = node ? T.model.floorOf(node) : {}
    if (floor || building?.view) return T.open((floor || building).id)
    if (I.view.finished) T.open(I.view.id)
    else I.enter()
  }

  toggleAuto() {
    const D = this.E.director
    if (D.auto) D.stopAuto()
    else D.startAuto(this.E.scene.autoDirector || {})
    this.sync()
  }

  help() {
    if (this.E.director.playing) return
    if (this.E.host.classList.contains('immersive')) this.leave()
    this.pops.close()
    this.helpBox.toggle()
  }

  letterbox(force) {
    this.E.host.classList.toggle('letterboxed', force)
  }

  /** hide everything but the scene, or bring it back; a running film keeps its own rules */
  immersive(on = !this.E.host.classList.contains('immersive')) {
    if (this.E.director.playing) return
    this._closeBoxes()
    this.E.host.classList.toggle('immersive', on)
    this.showBtn.hidden = !on
    this._keepFocus()
  }

  /** the focused button may just have been hidden: the scene takes over, so hotkeys go on working */
  _keepFocus() {
    const a = document.activeElement
    if (!a || a === document.body || this.E.host.contains(a)) this.E.host.focus({ preventScroll: true })
  }

  /** back to the full dashboard from a film or from immersive mode */
  leave() {
    if (this.E.director.playing) this.E.director.stop()
    this.immersive(false)
  }

  _closeBoxes() {
    this.pops.close()
    if (!this.helpBox.el.hidden) this.helpBox.toggle(false)
  }

  /** Play a storyboard full screen (letterbox, no chrome), optionally recording it */
  async playBoard(board, record = false) {
    const E = this.E
    if (!board) return
    const turn = (this._turn = (this._turn || 0) + 1)
    if (E.director.playing) E.director.stop()
    // the board before this one may still be closing its recording and restoring the view
    if (this._closing) await this._closing
    if (E.scope.disposed || turn !== this._turn) return
    this._closeBoxes()
    const on = (c) => E.host.classList.contains(c)
    const prev = { speed: E.clock.speed, weather: E.weather.current, lockHour: E.clock.lockHour, immersive: on('immersive'), letterbox: on('letterboxed') }
    // a paused scene would give a film without any movement
    if (!prev.speed) E.clock.speed = 1
    E.host.classList.add('immersive', 'directing')
    this.showBtn.hidden = false
    this._keepFocus()
    if (board.letterbox) this.letterbox(true)
    if (record) {
      E.recorder.overlay.letterbox = !!board.letterbox
      E.recorder.overlay.watermark = E.scene.meta.watermark || ''
      E.stage.setForcePost(true)
      E.recorder.start({ fps: 60 })
    }
    E.director.play(board, {
      onDone: () => { this._closing = this._endBoard(board, prev).finally(() => { this._closing = null }) }
    })
    this.sync()
  }

  /** Close the recording and put back what the storyboard changed */
  async _endBoard(board, prev) {
    const E = this.E
    E.host.classList.remove('directing')
    E.host.classList.toggle('immersive', prev.immersive)
    this.showBtn.hidden = !prev.immersive
    this.letterbox(prev.letterbox)
    // before the wait below: a shot or tour picked in the meantime must not be cancelled
    E.camera.free()
    if (E.recorder.recording) await E.recorder.stop({ name: board.id })
    if (E.scope.disposed) return
    E.stage.setForcePost(false)
    E.weather.set(prev.weather)
    E.clock.lockHour = prev.lockHour
    E.clock.speed = prev.speed
    this.sync()
  }

  sync() {
    this.header.sync()
    this.nav.sync()
    this.settings.sync()
  }

  tick() {
    if (this.E.host.classList.contains('immersive')) return
    for (const c of this.cards) if (c.el.isConnected) c.tick()
    this.header.tick()
    this.detail.tick()
    this.nav.tick()
    this.header.sync()
    if (!this.settings.el.hidden) this.settings.sync()
  }
}
