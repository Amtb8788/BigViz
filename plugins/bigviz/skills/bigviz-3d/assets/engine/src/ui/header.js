// Top bar: clock, topic tabs, title plate, tool buttons, and the row of big numbers below it.
// Without a header (mount({ header: false }) / ?header=0) the title plate and clock are gone
// and only tabs, tools and numbers stay, for pages that bring their own header.

import { h } from './dom.js'
import { icon } from './icons.js'
import { iconBtn } from './blocks.js'
import { WEATHER_LABELS } from '../systems/weather.js'

const STATUS_CN = { open: '已连接', connecting: '连接中', error: '连接失败', closed: '已断开', idle: '未连接' }
export const TOPICS = [['overview', '综合态势'], ['alarms', '告警预警'], ['ops', '设备运维']]

export class Header {
  /** @param {object} hud owner; provides setTopic, setHeader, immersive, toggleNight, help */
  constructor(engine, root, hud) {
    this.E = engine
    this.hud = hud
    const meta = engine.scene.meta
    this.time = h('b.hd__time')
    this.date = h('span.hd__date')
    this.tabs = engine.twin ? TOPICS.map(([id, name]) => h('button.tab', { 'data-topic': id, role: 'tab', onclick: () => hud.setTopic(id) }, name)) : []
    this.link = h('span.hd__link')
    this.nightBtn = iconBtn('moon', '白天 / 夜晚', () => hud.toggleNight())
    this.setBtn = iconBtn('sliders', '画面与面板设置', () => {})
    this.headBtn = iconBtn('header', '显示 / 隐藏头部', () => hud.setHeader())
    this.fullBtn = iconBtn('full', '全屏', () => this._fullscreen())
    const tools = h('div.hd__tools', {}, this.link, this.nightBtn, this.setBtn, this.headBtn,
      iconBtn('hide', '沉浸模式：隐藏界面 (H)', () => hud.immersive()), document.fullscreenEnabled ? this.fullBtn : null, iconBtn('help', '快捷键 (?)', () => hud.help()))
    this.el = h('header.hd', {},
      h('div.hd__clock', {}, this.time, this.date),
      h('div.hd__tabs', { role: 'tablist', 'aria-label': '专题' }, ...this.tabs),
      h('div.hd__plate', {}, h('h1', { text: meta.title }), h('p', { text: meta.subtitle || '' })),
      tools)
    this._numbers()
    root.append(this.el, this.kpis)
    this.sync()
    this.tick()
  }

  _numbers() {
    const E = this.E
    const T = E.twin
    const items = []
    if (T) {
      const total = T.registry.all().length
      items.push(
        ['device', '设备总数', () => total],
        ['wifi', '在线设备', () => T.registry.all().filter((d) => T.store.get(d.id)?.online !== false).length],
        ['alert', '今日告警', () => T.history.total, 'warn'],
        ['alert', '未恢复告警', () => T.store.alarms().filter((a) => a.level !== 'info').length, 'crit'])
    }
    items.push(['people', '现场人员', () => (E.building ? E.stats().workers : E.stats().people)])
    items.push(E.building
      ? ['floors', '已建楼层', () => Math.min(E.building.rig.N, Math.floor(E.progress.state.floors || 0))]
      : ['truck', '现场车辆', () => E.stats().vehicles])
    this.nums = items.map(([ic, name, get, tone]) => {
      const n = h('b')
      return { n, get, el: h(`div.kpi${tone ? `.is-${tone}` : ''}`, {}, h('i.kpi__ic', {}, icon(ic)), h('span.kpi__t', { text: name }), n) }
    })
    this.kpis = h('div.kpis', { 'aria-label': '关键数字' }, ...this.nums.map((k) => k.el))
  }

  async _fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await this.E.host.requestFullscreen()
    } catch { this.E.log('浏览器不允许全屏', '!') }
  }

  sync() {
    for (const t of this.tabs) {
      const on = t.dataset.topic === this.hud.topic
      t.classList.toggle('is-on', on)
      t.setAttribute('aria-selected', String(on))
    }
    const night = this.hud.isNight()
    if (night !== this._night) { this._night = night; this.nightBtn.replaceChildren(icon(night ? 'sun' : 'moon')) }
    const a = this.E.twin?.adapter
    // without an adapter the embedding page feeds the values itself
    this.link.hidden = !a
    const s = a?.status || 'closed'
    this.link.dataset.state = s
    this.link.textContent = a?.kind === 'mock' ? '演示数据' : `设备数据${STATUS_CN[s] || s}`
  }

  tick() {
    const { day, time } = this.E.clock.label()
    this.time.textContent = time
    this.date.textContent = `第 ${day} 天　${WEATHER_LABELS[this.E.weather.current]}`
    for (const k of this.nums) {
      const v = String(k.get())
      if (k.n.textContent !== v) k.n.textContent = v
    }
  }
}
