// Text that floats over the scene: speech bubbles, value tags of alarming / selected devices,
// and the caption of a storyboard (mirrors what the recorder burns into the video).

import * as THREE from 'three'
import { h } from './dom.js'

const v = new THREE.Vector3()
const MAX_TAGS = 14

/** reuses elements frame after frame; hide(n) hides everything from index n on */
class Pool {
  constructor(layer, make) {
    this.layer = layer
    this.make = make
    this.els = []
  }

  get(i) {
    return (this.els[i] ||= this.layer.appendChild(this.make()))
  }

  hide(from) {
    for (let i = from; i < this.els.length; i++) this.els[i].hidden = true
  }
}

export class Labels {
  constructor(engine, root) {
    this.E = engine
    this.bubbles = true
    this.layer = h('div.overlay', { 'aria-hidden': 'true' })
    this.caption = h('div.caption', { role: 'status' })
    this.caption.hidden = true
    this.bubblePool = new Pool(this.layer, () => h('div.bubble'))
    this.tagPool = new Pool(this.layer, () => h('div.tag'))
    // floors of a stack and rooms of a floor: buttons, the scene behind them stays draggable
    this.placePool = new Pool(this.layer, () => { const el = h('button.pl', { tabindex: '-1', onclick: () => engine.twin.enterPlace(el.dataset.id) }); return el })
    root.append(this.layer, this.caption)
    engine.bus.on('frame', () => this._frame())
  }

  _frame() {
    const off = this.E.host.classList.contains('immersive')
    this.bubblePool.hide(off || !this.bubbles ? 0 : this._bubbles())
    this.tagPool.hide(off || !this.E.twin ? 0 : this._tags())
    this.placePool.hide(off || !this.E.twin?.interior.active ? 0 : this._places())
    this._caption()
  }

  /** names on the open building: floors beside a stack, rooms above their floor */
  _places() {
    const I = this.E.twin.interior
    if (!I.view.finished) return 0
    const hot = `${I.view.id}.F${I.hot + 1}`
    let n = 0
    for (const p of I.view.places(I.mode, I.floor)) {
      const at = this.E.project(v.copy(p.pos))
      // the numbers of the title bar are up there
      if (!at.visible || at.y < this.E.stage.size.h * 0.13) continue
      const el = this.placePool.get(n++)
      if (el.dataset.id !== p.id) {
        el.dataset.id = p.id
        el.textContent = p.text
        el.classList.toggle('is-floor', I.mode === 'stack')
      }
      el.classList.toggle('is-hot', p.id === hot)
      el.style.transform = I.mode === 'stack' ? `translate(max(${at.x}px - 108%, var(--lv-end)), ${at.y}px) translateY(-50%)` : `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`
      el.hidden = false
    }
    return n
  }

  _bubbles() {
    const E = this.E
    let n = 0
    for (const b of E.bubbles) {
      const o = b.e.object3d
      if (!o.visible) continue
      const walker = b.e.kind === 'walker'
      v.set(o.position.x, (b.e.agent?.y ?? o.position.y) + (walker ? 3 : 6), o.position.z)
      const p = E.project(v)
      if (!p.visible) continue
      const el = this.bubblePool.get(n++)
      if (el.textContent !== b.text) el.textContent = b.text
      el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`
      el.style.opacity = Math.min(1, b.t / 0.4, (b.life - b.t) / 0.25 + 0.2)
      el.hidden = false
    }
    return n
  }

  _tags() {
    const T = this.E.twin
    let n = 0
    for (const it of T.markers.items.values()) {
      if (!it.shown || n >= MAX_TAGS) continue
      const sel = T.markers.selected === it.d.id
      if (!sel && it.level !== 'warn' && it.level !== 'critical') continue
      const p = this.E.project(it.pos)
      if (!p.visible) continue
      const el = this.tagPool.get(n++)
      const s = T.store.visual(it.d.id)
      const text = sel ? `${it.d.name}　${s.label}` : s.label
      if (el.textContent !== text) el.textContent = text
      el.style.setProperty('--tone', s.color)
      el.style.transform = `translate(${p.x + it.off.x}px, ${p.y + it.off.y}px) translate(-50%, calc(-100% - 18px))`
      el.style.opacity = it.opacity < 0.5 ? '0.6' : ''
      el.hidden = false
    }
    return n
  }

  _caption() {
    const E = this.E
    const cap = E.director.caption
    const rec = E.recorder
    rec.overlay.caption = cap
    rec.overlay.day = E.director.playing ? `Day ${String(E.clock.wholeDay).padStart(2, '0')}  ${E.clock.label().time}` : ''
    // while recording, the caption is already part of the picture
    this.caption.hidden = !cap || rec.recording
    if (this.caption.hidden) return
    const key = `${cap.title}|${cap.sub}`
    if (this.key !== key) {
      this.key = key
      this.caption.replaceChildren(h('b', { text: cap.title }), h('span', { text: cap.sub }))
    }
    this.caption.style.opacity = Math.min(1, cap.t / 0.6, Math.max(0, cap.life - cap.t) / 0.6)
  }
}
