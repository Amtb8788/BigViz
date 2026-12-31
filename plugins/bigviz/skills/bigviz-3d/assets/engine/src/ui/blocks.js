// Shared building blocks of the dashboard: titled cards, device rows, popup handling.

import { h } from './dom.js'
import { icon } from './icons.js'
import { LEVEL_CN } from '../twin/bindings.js'

/** Titled card of a side column. `extra` sits at the right end of the title bar. */
export function card(id, title, { extra = null, grow = false } = {}, ...body) {
  const el = h(`section.cd${grow ? '.is-grow' : ''}`, { 'data-card': id, 'aria-label': title },
    h('header.cd__hd', {}, h('h2', { text: title }), extra),
    h('div.cd__bd', {}, ...body))
  return { id, title, el }
}

export const iconBtn = (name, label, onclick, cls = '') => h(`button.ib${cls}`, { title: label, 'aria-label': label, onclick }, icon(name))

/** Rows of devices with a live value and a state dot; refresh() updates all of them */
export class DeviceRows {
  /** @param {object} twin @param {(id: string) => void} onpick */
  constructor(twin, onpick) {
    this.T = twin
    this.onpick = onpick
    this.rows = []
  }

  clear() {
    this.rows = []
  }

  make(d) {
    const val = h('span.dev__v')
    const dot = h('i.dot')
    const el = h('button.dev', { 'data-type': d.type, onclick: () => this.onpick(d.id) },
      h('b.glyph', { text: d.icon, style: { color: d.color } }), h('span.dev__n', { text: d.name }), val, dot)
    this.rows.push({ d, val, dot, el })
    return el
  }

  refresh() {
    for (const r of this.rows) {
      const v = this.T.store.visual(r.d.id)
      if (r.val.textContent !== v.label) r.val.textContent = v.label
      r.dot.style.background = v.color
      r.dot.title = this.T.store.get(r.d.id)?.online === false ? LEVEL_CN.offline : LEVEL_CN[v.level]
    }
  }
}

/** One popup open at a time; closes on Escape or when the user grabs the scene */
export class Popups {
  constructor(engine) {
    this.E = engine
    this.open = null
    engine.scope.on(engine.canvas, 'pointerdown', () => this.close())
  }

  /** wire a button to a popup element */
  bind(btn, el, onopen) {
    el.hidden = true
    btn.setAttribute('aria-expanded', 'false')
    btn.setAttribute('aria-haspopup', 'true')
    btn.addEventListener('click', () => {
      const same = this.open?.el === el
      this.close()
      if (same) return
      el.hidden = false
      btn.setAttribute('aria-expanded', 'true')
      this.open = { btn, el }
      onopen?.()
    })
  }

  /**
   * @param {boolean} [back] focus returns to the button instead of the scene
   * @returns {boolean} true when something was open
   */
  close(back = false) {
    if (!this.open) return false
    const { btn, el } = this.open
    const had = el.contains(document.activeElement)
    el.hidden = true
    btn.setAttribute('aria-expanded', 'false')
    this.open = null
    // focus inside a hidden box would be lost, and the hotkeys with it
    if (had) (back ? btn : this.E.host).focus({ preventScroll: true })
    return true
  }
}

/** Row of mutually exclusive chips; mark(value) shows the current one */
export function chips(items, onpick, label) {
  const btns = items.map(([text, value]) => h('button.chip', { onclick: () => onpick(value) }, text))
  const el = h('div.chips', { role: 'group', 'aria-label': label }, ...btns)
  return {
    el,
    mark: (value) => btns.forEach((b, i) => {
      const on = items[i][1] === value
      b.classList.toggle('is-on', on)
      b.setAttribute('aria-pressed', String(on))
    })
  }
}
