// Detail card: takes the place of the right column while something is selected. Shows a device
// (live values + sparklines), a place in the twin tree (its devices) or a person / vehicle.

import * as THREE from 'three'
import { h, fill } from './dom.js'
import { icon } from './icons.js'
import { DeviceRows, iconBtn } from './blocks.js'
import { sparkline } from './charts.js'
import { seatsOf } from '../indoor/plan.js'
import { LEVEL_COLORS, LEVEL_CN, fmtValue } from '../twin/bindings.js'

const KIND_CN = { site: '场地', building: '建筑', floor: '楼层', room: '房间', corridor: '走廊', component: '构件', zone: '区域', vehicle: '车辆', machine: '机械', person: '人员', prop: '设施', entity: '对象', walker: '人员' }
const v3 = new THREE.Vector3()
const fact = (name, value) => h('li', {}, h('span', { text: name }), h('b', { text: value }))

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
    const { building, floor } = node ? T.model.floorOf(node) : {}
    const I = T.interior
    const here = I.active && I.view.id === building?.id
    const enter = floor && floor.floor < I.builtFloors(building.id) && !(here && I.mode === 'floor' && I.floor === floor.floor)
    const apart = node?.kind === 'building' && node.view && !here
    const walker = entity?.kind === 'walker'
    // buildings have no activity of their own
    this.status = entity && !node?.view ? h('span') : null
    fill(this.el,
      this._head(node?.level ? building.name : info.role || KIND_CN[node?.kind || entity?.kind] || '对象', node?.room?.label || node?.name || entity.name),
      info.desc ? h('p.dt__desc', { text: info.desc }) : null,
      this.status ? h('p.dt__state', {}, h('i.dot', { style: { background: LEVEL_COLORS.ok } }), this.status) : null,
      ...this._place(node),
      devs.length ? h('h3', { text: `设备 ${devs.length} 台` }) : null,
      devs.length ? h('div.devs', {}, ...devs.slice(0, 40).map((d) => this.devs.make(d))) : null,
      h('div.dt__acts', {},
        apart ? this._btn('floors', '进入楼内', () => T.open(node.id)) : null,
        enter ? this._btn('floors', `进入 ${floor.floor + 1} 层`, () => (building.view ? T.open(floor.id) : I.enter(floor.floor))) : null,
        entity?.agent ? this._btn('follow', '跟随', () => { E.director.stopAuto(); E.camera.follow(entity, walker ? 12 : 26) }) : null,
        this._btn('target', '定位', () => (node ? T.flyTo(node.id) : E.camera.focus(entity.object3d.position.clone(), walker ? 14 : 40)))))
  }

  /** facts about a building, a floor or a room, with the places inside it to go on to */
  _place(node) {
    const T = this.T
    if (node?.kind === 'building' && node.view) {
      const list = node.children
      const m2 = list.reduce((n, f) => n + Math.round(f.level.plan.W * f.level.plan.D), 0)
      return [
        h('ul.facts', {}, fact('楼层', `${list.length} 层`), fact('高度', `${Math.round(node.view.height)} 米`), fact('建筑面积', `${m2} ㎡`)),
        h('h3', { text: '各层用途' }),
        h('div.places', {}, ...[...list].reverse().map((f) => this._row(`${f.floor + 1}F`, f.level.title, () => T.open(f.id))))
      ]
    }
    if (node?.level) {
      const rooms = node.children.filter((r) => r.room.kind === 'room' && r.room.no)
      const p = node.level.plan
      const seats = rooms.reduce((n, r) => n + seatsOf(r.room), 0)
      return [
        h('ul.facts', {}, fact('面积', `${Math.round(p.W * p.D)} ㎡`), fact('房间', `${rooms.length} 间`), seats ? fact('可容纳', `${seats} 人`) : null),
        h('h3', { text: '房间' }),
        h('div.places', {}, ...rooms.map((r) => this._row(r.room.no, r.room.name.replace(` ${r.room.no}`, ''), () => { T.select(r.id); T.flyTo(r.id) }, `${r.room.area} ㎡`)))
      ]
    }
    if (node?.room?.area) {
      const seats = seatsOf(node.room)
      return [h('ul.facts', {}, fact('面积', `${node.room.area} ㎡`), node.room.no ? fact('房号', node.room.no) : null, seats ? fact('可容纳', `${seats} 人`) : null)]
    }
    return []
  }

  _row(no, name, onclick, note) {
    return h('button.place', { onclick }, h('b', { text: no }), h('span', { text: name }), note ? h('small', { text: note }) : null)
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
