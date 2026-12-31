// Rail beside the left column while a building is open: its name, the floors from top to
// bottom, the way back. Works for finished buildings and for the one under construction.

import { h, fill } from './dom.js'
import { icon } from './icons.js'

export class Levels {
  constructor(engine, root) {
    this.T = engine.twin
    this.I = engine.twin.interior
    this.el = h('nav.lv', { 'aria-label': '楼层' })
    this.el.hidden = true
    root.append(this.el)
    this.I.onChange(() => this.sync())
    engine.bus.on('frame', () => { if (this.I.active && this.I.view.count !== this.n) this.sync() })
  }

  sync() {
    const { I, T } = this
    this.el.hidden = !I.active
    this.root()?.classList.toggle('is-inside', I.active)
    if (!I.active) { this.id = null; return }
    const v = I.view
    if (this.id !== v.id || this.n !== v.count) this._build(v)
    this.whole?.classList.toggle('is-on', I.mode === 'stack')
    this.btns.forEach((b, i) => {
      const on = I.mode === 'floor' && I.floor === i
      b.classList.toggle('is-on', on)
      b.setAttribute('aria-pressed', String(on))
      if (on) b.scrollIntoView({ block: 'nearest' })
    })
    this.exit.lastChild.textContent = I.mode === 'floor' && v.canStack ? '返回分层' : '回到室外'
    this.exit.onclick = () => (I.mode === 'floor' && v.canStack ? T.open(v.id) : T.leave())
  }

  root() { return this.el.parentElement }

  _build(v) {
    this.id = v.id
    this.n = v.count
    const go = (i) => (v.finished ? this.T.open(`${v.id}.F${i + 1}`) : this.I.enter(i))
    this.btns = Array.from({ length: v.count }, (_, i) => h('button.lv__f', { onclick: () => go(i) },
      h('b', { text: `${i + 1}F` }), v.levels ? h('span', { text: v.levels[i].title }) : null))
    this.whole = v.canStack ? h('button.lv__f.lv__all', { onclick: () => this.T.open(v.id) }, icon('floors'), h('span', { text: '整栋分层' })) : null
    this.exit = h('button.lv__out', {}, icon('left'), h('span'))
    fill(this.el, h('h2', { text: v.name }), this.whole, h('div.lv__list', {}, ...[...this.btns].reverse()), this.exit)
  }
}
