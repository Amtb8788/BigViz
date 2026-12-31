// Grid of viewpoints with thumbnails, hotkeys and availability ("not on site yet").

import * as THREE from 'three'
import { h } from './dom.js'
import { icon } from './icons.js'

const TYPE_CN = { orbit: '环绕', follow: '跟随', dolly: '运镜', crane: '驾驶室', ride: '随车', top: '俯视', street: '街景', walk: '漫游', static: '定点' }

export class ShotGrid {
  /** @param {object} engine @param {() => void} onpick called after the user picked a card */
  constructor(engine, onpick) {
    this.E = engine
    const list = engine.shots.filter((s) => s.dock !== false)
    this.cards = list.map((shot, i) => {
      const key = shot.key ?? (i < 9 ? String(i + 1) : i === 9 ? '0' : '')
      const img = h('span.shot__img', {}, icon(shot.type === 'walk' ? 'walk' : 'camera'))
      const na = h('span.shot__na')
      const el = h('button.shot', { title: shot.hint || shot.name, onclick: () => { if (this.play(shot)) onpick() } },
        img, h('b', { text: shot.name }), h('small', { text: shot.sub || TYPE_CN[shot.type] || '镜头' }), key ? h('kbd', { text: key }) : null, na)
      return { shot, key, img, na, el }
    })
    this.el = h('div.shots', {}, ...this.cards.map((c) => c.el))
    engine.scope.after(1200, () => this.refresh())
  }

  play(s) {
    if (!s || !this.E.shotAvailable(s)) return false
    this.E.director.stopAuto()
    this.E.camera.play(s)
    return true
  }

  /** @returns {boolean} true when the key belongs to a viewpoint */
  key(k) {
    const c = this.cards.find((x) => x.key && x.key === k)
    if (c) this.play(c.shot)
    return !!c
  }

  sync() {
    const cur = this.E.camera.shot?.id
    for (const c of this.cards) {
      const ok = this.E.shotAvailable(c.shot)
      c.el.classList.toggle('is-on', c.shot.id === cur)
      c.el.disabled = !ok
      const text = ok ? '' : c.shot.when || '暂不在场'
      if (c.na.textContent !== text) c.na.textContent = text
    }
  }

  /** render every shot once, one per frame */
  refresh() {
    const E = this.E
    const cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 2000)
    const todo = this.cards.filter((c) => c.shot.type !== 'walk')
    const next = () => {
      const c = todo.shift()
      if (!c) return
      if (E.shotAvailable(c.shot)) this._thumb(cam, c)
      E.scope.nextFrame(next)
    }
    E.scope.nextFrame(next)
  }

  _thumb(cam, { shot, img }) {
    const E = this.E
    try {
      const pose = E.camera.evalShot(shot, shot.thumbT ?? 2)
      cam.fov = pose.fov
      cam.position.copy(pose.pos)
      cam.lookAt(pose.look)
      E.scene.hooks?.view?.(E.ctx, shot, cam.position)
      const url = E.stage.snapshot(cam)
      img.style.backgroundImage = `url(${url})`
      img.classList.add('has-img')
    } catch (err) {
      console.warn('thumb failed', shot.id, err)
    } finally {
      E.scene.hooks?.view?.(E.ctx, null, E.camera.camera.position)
    }
  }
}
