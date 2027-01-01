// Detail card: takes the place of the right column while something is selected. Shows a device
// (live values + sparklines), a place in the twin tree (its devices) or a person / vehicle.

import * as THREE from 'three'
import { h, fill } from './dom.js'
import { icon } from './icons.js'
import { DeviceRows, iconBtn } from './blocks.js'
import { sparkline } from './charts.js'
import { LEVEL_COLORS, LEVEL_CN, fmtValue } from '../twin/bindings.js'

const KIND_CN = { site: '场地', building: '建筑', floor: '楼层', room: '房间', corridor: '走廊', component: '构件', zone: '区域', vehicle: '车辆', machine: '机械', person: '人员', prop: '设施', entity: '对象', walker: '人员' }
const v3 = new THREE.Vector3()

export class Detail {
  constructor(engine, hud) {
    this.E = engine
    this.T = engine.twin
    this.hud = hud
    this.el = h('section.dt', { 'aria-label': '对象详情', 'aria-live': 'off' })
    this.el.hidden = true
    this.devs = this.T ? new DeviceRows(this.T, (id) => hud.goto(id)) : null
    engine.bus.on('select', () => this.render())
    this.T?.onChange(() => this.render())
  }

  close() {
    this.E.picker.select(null)
    this.T?.select(null)
    this.render()
  }

  /** the twin selection wins; without a twin node it is whatever was clicked */
  _target() {
    const sel = this.T?.selected
    if (sel?.device) return { device: sel.device }
    if (sel?.node) {
      const e = sel.node.entity
      return { node: sel.node, entity: e && e.id === sel.node.id ? e : null }
    }
    const e = this.E.picker.selected
    return e ? { entity: e } : null
  }

  render() {
    const t = this._target()
    this.props = []
    this.devs?.clear()
    this.status = this.where = null
    this.el.hidden = !t
    this.hud.showDetail(!!t)
    if (!t) return
    if (t.device) this._device(t.device)
    else this._object(t)
    this.tick()
  }

  _head(kind, name, glyph) {
    return h('header.dt__hd', {},
      glyph || null,
      h('div', {}, h('small', { text: kind }), h('h2', { text: name })),
      iconBtn('close', '关闭详情', () => this.close()))
  }

  _btn(ic, text, onclick) {
    return h('button.btn', { onclick }, icon(ic), text)
  }

  _device(d) {
    const T = this.T
    const host = T.hostOf(d)
    const rows = Object.values(d.props).map((p) => {
      const val = h('b')
      const lvl = h('em')
      const line = p.states ? null : h('canvas.prop__line', { 'aria-hidden': 'true' })
      this.props.push({ d, p, val, lvl, line })
      const th = [p.warn != null && `预警 ≥ ${p.warn}`, p.alarm != null && `报警 ≥ ${p.alarm}`, p.warnLow != null && `预警 ≤ ${p.warnLow}`].filter(Boolean).join('　')
      return h('li.prop', {}, h('span.prop__n', { text: p.name || p.key }), val, lvl, line, th ? h('small', { text: th }) : null)
    })
    this.where = d.track ? h('p.dt__pos') : null
    fill(this.el,
      this._head(T.registry.types[d.type]?.name || d.type, d.name, h('b.dt__glyph', { text: d.icon, style: { color: d.color } })),
      host ? h('button.dt__host', { onclick: () => T.select(host.id) }, `所在位置：${host.room?.label || host.name}`) : null,
      this.where,
      h('ul.props', {}, ...rows),
      h('div.dt__acts', {}, this._btn('target', '定位', () => T.flyTo(d.id))))
  }

  _object({ node, entity }) {
    const T = this.T
    const E = this.E
    const info = entity?.info || {}
    const devs = node ? T.devicesOn(node) : []
    const floor = node ? T.model.floorOf(node).floor : null
    const enter = floor && floor.floor < T.interior.builtFloors() && !(T.interior.active && T.interior.floor === floor.floor)
    const walker = entity?.kind === 'walker'
    this.status = entity ? h('span') : null
    fill(this.el,
      this._head(info.role || KIND_CN[node?.kind || entity?.kind] || '对象', node?.room?.label || node?.name || entity.name),
      info.desc ? h('p.dt__desc', { text: info.desc }) : null,
      entity ? h('p.dt__state', {}, h('i.dot', { style: { background: LEVEL_COLORS.ok } }), this.status) : null,
      devs.length ? h('h3', { text: `设备 ${devs.length} 台` }) : null,
      devs.length ? h('div.devs', {}, ...devs.slice(0, 40).map((d) => this.devs.make(d))) : null,
      h('div.dt__acts', {},
        enter ? this._btn('floors', `进入 ${floor.floor + 1} 层`, () => T.interior.enter(floor.floor)) : null,
        entity?.agent ? this._btn('follow', '跟随', () => { E.director.stopAuto(); E.camera.follow(entity, walker ? 12 : 26) }) : null,
        this._btn('target', '定位', () => (node ? T.flyTo(node.id) : E.camera.focus(entity.object3d.position.clone(), walker ? 14 : 40)))))
  }

  tick() {
    if (this.el.hidden) return
    const t = this._target()
    if (this.status && t?.entity) {
      const s = t.entity.status || '待命'
      if (this.status.textContent !== s) this.status.textContent = s
    }
    this.devs?.refresh()
    for (const r of this.props) {
      const st = this.T.store.get(r.d.id)
      const lvl = st?.online === false ? 'offline' : st?.levels[r.p.key] || 'ok'
      r.val.textContent = fmtValue(r.p, st?.values[r.p.key])
      r.lvl.textContent = LEVEL_CN[lvl]
      r.lvl.style.color = LEVEL_COLORS[lvl]
      if (r.line) sparkline(r.line, this.T.store.history(r.d.id, r.p.key), r.p, LEVEL_COLORS[lvl])
    }
    if (this.where && t?.device) {
      const p = this.T.devicePos(t.device, undefined, v3)
      this.where.textContent = `坐标 ${p.x.toFixed(1)}，${p.z.toFixed(1)}，高 ${p.y.toFixed(1)} 米`
    }
  }
}
