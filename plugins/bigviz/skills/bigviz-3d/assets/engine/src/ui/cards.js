// Cards of the side columns, all fed by the twin store and the engine log: device overview,
// device types, alarm handling, alarm trend, alarm ranking, latest alarms, device list, log.

import { h, fill } from './dom.js'
import { card, DeviceRows } from './blocks.js'
import { RingChart, HourChart, rankRows } from './charts.js'
import { LEVEL_COLORS, LEVEL_CN, fmtValue } from '../twin/bindings.js'

const legend = (color, name) => {
  const n = h('b')
  return { n, el: h('li', {}, h('i.dot', { style: { background: color } }), h('span', { text: name }), n) }
}

/** `info` entries (a camera saw movement ...) are notices, not alarms */
const isAlarm = (a) => a.level === 'warn' || a.level === 'critical'

/** online ring + device states */
function overview(E, T) {
  const ring = new RingChart('在线率')
  const defs = [['正常', LEVEL_COLORS.ok], ['预警', LEVEL_COLORS.warn], ['报警', LEVEL_COLORS.critical], ['离线', LEVEL_COLORS.offline]]
  const rows = defs.map(([name, color]) => legend(color, name))
  return {
    ...card('overview', '设备总览', {}, h('div.split', {}, ring.el, h('ul.legend', {}, ...rows.map((r) => r.el)))),
    tick() {
      const c = [0, 0, 0, 0]
      const all = T.registry.all()
      for (const d of all) {
        const lvl = T.store.level(d.id)
        c[T.store.get(d.id)?.online === false ? 3 : lvl === 'critical' ? 2 : lvl === 'warn' ? 1 : 0]++
      }
      rows.forEach((r, i) => { r.n.textContent = c[i] })
      ring.set(c.map((v, i) => ({ v, color: defs[i][1] })), all.length ? `${Math.round(((all.length - c[3]) / all.length) * 100)}%` : '—')
    }
  }
}

/** one tile per device type; click shows only that type in the scene */
function types(E, T) {
  let only = null
  const all = T.registry.usedTypes()
  const tiles = all.map((t) => {
    const def = T.registry.types[t]
    const n = h('b')
    const el = h('button.tile', { title: `只看${def.name}`, 'aria-pressed': 'false', onclick: () => {
      only = only === t ? null : t
      for (const x of all) T.markers.setTypeVisible(x, !only || x === only)
    } }, h('i.tile__ic', { text: def.icon, style: { color: def.color } }), h('span', { text: def.name }), n)
    return { t, n, el }
  })
  return {
    ...card('types', '设备分类', { extra: h('span.cd__note', { text: '在线 / 总数' }) }, h(`div.tiles${all.length > 8 ? '.is-many' : ''}`, {}, ...tiles.map((x) => x.el))),
    tick() {
      if (only && all.some((x) => T.markers.hiddenTypes.has(x) === (x === only))) only = null
      for (const x of tiles) {
        const ds = T.registry.byType(x.t)
        x.n.textContent = `${ds.filter((d) => T.store.get(d.id)?.online !== false).length}/${ds.length}`
        x.el.classList.toggle('is-on', only === x.t)
        x.el.setAttribute('aria-pressed', String(only === x.t))
        x.el.classList.toggle('is-alarm', ds.some((d) => T.store.level(d.id) === 'critical'))
      }
    }
  }
}

/** what happened to the alarms raised since the scene opened */
function handling(E, T) {
  const ring = new RingChart('处置率')
  const defs = [['待处理', LEVEL_COLORS.critical], ['已确认', LEVEL_COLORS.warn], ['已恢复', LEVEL_COLORS.ok]]
  const rows = defs.map(([name, color]) => legend(color, name))
  const bars = h('div.ranks')
  return {
    ...card('handling', '告警处置', {}, h('div.split', {}, ring.el, h('ul.legend', {}, ...rows.map((r) => r.el))), bars),
    tick() {
      const log = T.store.log().filter(isAlarm)
      const c = [0, 0, 0]
      const lv = { critical: 0, warn: 0 }
      for (const a of log) {
        c[a.cleared != null ? 2 : a.acked ? 1 : 0]++
        lv[a.level]++
      }
      rows.forEach((r, i) => { r.n.textContent = c[i] })
      ring.set(c.map((v, i) => ({ v, color: defs[i][1] })), log.length ? `${Math.round(((c[1] + c[2]) / log.length) * 100)}%` : '—')
      const key = `${lv.critical}/${lv.warn}`
      if (key === this.key) return
      this.key = key
      bars.replaceChildren(...rankRows(['critical', 'warn'].map((l) => ({ name: LEVEL_CN[l], n: lv[l], color: LEVEL_COLORS[l] })), { numbered: false }))
    }
  }
}

function trend(E, T) {
  const chart = new HourChart()
  return {
    ...card('trend', '告警趋势', { grow: true, extra: h('span.cd__note.keys', {}, h('i.is-bar'), '今日', h('i.is-line'), '昨日') }, chart.el),
    tick() { chart.set(T.history.today.hours, T.history.before.hours, T.now().hour) }
  }
}

function kinds(E, T) {
  const box = h('div.ranks')
  return {
    ...card('kinds', '今日告警类型', {}, box),
    tick() {
      const rows = T.history.ranking(5)
      const key = rows.map((r) => r.name + r.n).join()
      if (key === this.key) return
      this.key = key
      if (rows.length) box.replaceChildren(...rankRows(rows))
      else box.replaceChildren(h('p.empty', { text: '今天还没有告警' }))
    }
  }
}

/** newest alarms: click flies to the device, active ones can be acknowledged */
function latest(E, T, hud) {
  const list = h('ol.alarms')
  let dirty = true
  for (const ev of ['alarm', 'clear', 'alarm.level', 'ack']) T.store.on(ev, () => { dirty = true })
  const item = (a) => {
    const state = a.cleared != null ? '已恢复' : a.acked ? '已确认' : null
    const spec = T.registry.get(a.device)?.props[a.prop]
    return h('li', { 'data-id': a.id, 'data-level': a.level, class: a.cleared != null ? 'is-old' : null },
      h('button.alarm', { title: '定位到设备', onclick: () => hud.goto(a.device) },
        h('span.alarm__top', {}, h('em', { text: LEVEL_CN[a.level] }), h('b', { text: a.deviceName })),
        h('span.alarm__sub', { text: `${a.propName} ${fmtValue(spec, a.value)}　${a.when || ''}` })),
      state ? h('span.alarm__st', { text: state }) : h('button.chip', { 'aria-label': `确认告警：${a.deviceName}`, onclick: () => T.store.ack(a.id) }, '确认'))
  }
  return {
    ...card('latest', '最新告警', { grow: true }, list),
    tick() {
      if (!dirty) return
      dirty = false
      const log = T.store.log().filter(isAlarm).slice(0, 20)
      const had = list.contains(document.activeElement) ? document.activeElement : null
      const id = had?.closest('li')?.dataset.id
      fill(list, ...(log.length ? log.map(item) : [h('li.empty', { text: '暂无告警，全部正常' })]))
      // the list was rebuilt under the keyboard focus
      if (id) {
        const li = [...list.children].find((x) => x.dataset.id === id) || list.firstElementChild
        ;((had.matches('.chip') && li.querySelector('.chip')) || li.querySelector('button'))?.focus({ preventScroll: true })
      }
    }
  }
}

function deviceList(E, T, hud) {
  const rows = new DeviceRows(T, (id) => hud.goto(id))
  const all = T.registry.usedTypes().flatMap((t) => T.registry.byType(t))
  return {
    ...card('devices', '设备列表', { grow: true }, h('div.devs', {}, ...all.map((d) => rows.make(d)))),
    tick() { rows.refresh() }
  }
}

/** what is going on in the scene right now */
function activity(E) {
  const none = h('li.empty', { text: '有新动静会显示在这里' })
  const list = h('ol.log', {}, none)
  const add = (l) => {
    none.remove()
    list.prepend(h('li', {}, h('time', { text: l.time }), h('i', { text: l.icon }), h('span', { text: l.text })))
    while (list.children.length > 12) list.lastChild.remove()
  }
  E.logs.slice(-12).forEach(add)
  E.bus.on('log', add)
  return { ...card('activity', '现场动态', {}, list), tick() {} }
}

/** @returns {{ id: string, title: string, el: HTMLElement, tick: () => void }[]} */
export function buildCards(E, hud) {
  const T = E.twin
  const twin = T ? [overview, types, handling, trend, kinds, latest, deviceList].map((make) => make(E, T, hud)) : []
  return [...twin, activity(E)]
}
