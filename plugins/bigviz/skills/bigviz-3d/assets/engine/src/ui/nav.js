// Bottom navigation: a strip of round badges. Some act at once (overview, walk, auto tour),
// the others open a popup above the strip (viewpoints, devices, floors, time, storyboards).

import { h, fill } from './dom.js'
import { icon } from './icons.js'
import { DeviceRows, chips } from './blocks.js'
import { ShotGrid } from './shots.js'
import { Recorder } from '../systems/recorder.js'
import { SPEEDS } from '../core/clock.js'
import { WEATHERS, WEATHER_LABELS } from '../systems/weather.js'

const HOURS = [['跟随', null], ['清晨', 7], ['正午', 12], ['黄昏', 18.4], ['夜晚', 21.5]]
const PHASE_CN = { foundation: '基础施工', columns: '立柱施工', formwork: '支模', rebar: '绑扎钢筋', pour: '浇筑混凝土', cure: '养护', done: '主体完成' }

export class Nav {
  constructor(engine, root, hud) {
    this.E = engine
    this.hud = hud
    this.pops = hud.pops
    this.items = []
    this.strip = h('div.nav__strip')
    this.status = h('p.nav__status', { role: 'status' })
    this.bar = h('div.nav__progress', {}, h('i'))
    this.el = h('nav.nav', { 'aria-label': '场景导航' }, this.status, this.strip, this.bar)
    this.shots = new ShotGrid(engine, () => this.pops.close())
    this._items()
    root.append(this.el)
    engine.bus.on('frame', () => {
      if (engine.director.playing) this.bar.firstChild.style.transform = `scaleX(${engine.director.progress})`
    })
    this.sync()
  }

  _items() {
    const E = this.E
    const home = E.shots.find((s) => s.id === E.scene.camera?.home) || E.shots[0]
    const walk = E.shots.find((s) => s.type === 'walk')
    this._act('home', '全景', () => this.shots.play(home), () => !!home && E.camera.shot?.id === home.id)
    this._pop('camera', '镜头', this.shots.el, () => this.shots.refresh())
    if (E.twin) this._pop('device', '设备', this._devices(), () => { this.devRows.refresh(); this.search.focus({ preventScroll: true }) })
    if (E.twin?.interior.views.size) this._pop('floors', E.building ? '楼层' : '楼栋', this._floors(), () => this._syncFloors(), () => E.twin.interior.active)
    this._pop('sun', E.building ? '施工进度' : '时间天气', this._time())
    if (walk) this._act('walk', '漫游', () => (E.camera.mode === 'walk' ? E.camera.free() : this.shots.play(walk)), () => E.camera.mode === 'walk')
    this._act('auto', '自动巡游', () => this.hud.toggleAuto(), () => E.director.auto)
    if (E.scene.storyboards?.length) this._pop('film', '分镜短片', this._boards(), null, () => E.director.playing)
  }

  _badge(ic, name) {
    return h('button.nv', { 'aria-label': name }, h('i.nv__ic', {}, icon(ic)), h('span', { text: name }))
  }

  _act(ic, name, run, on) {
    const btn = this._badge(ic, name)
    btn.addEventListener('click', () => { this.pops.close(); run(); this.hud.sync() })
    this.items.push({ btn, on })
    this.strip.append(btn)
  }

  _pop(ic, name, body, onopen, on) {
    const btn = this._badge(ic, name)
    const el = h('div.pop', { 'aria-label': name }, body)
    this.pops.bind(btn, el, onopen)
    this.items.push({ btn, on })
    this.strip.append(h('div.nav__slot', {}, btn, el))
  }

  // ---- devices
  _devices() {
    const T = this.E.twin
    this.devRows = new DeviceRows(T, (id) => { this.pops.close(); this.hud.goto(id) })
    const list = h('div.devs', {}, ...T.registry.usedTypes().flatMap((t) => T.registry.byType(t)).map((d) => this.devRows.make(d)))
    const none = h('p.empty', { text: '没有找到这台设备' })
    none.hidden = true
    this.search = h('input.search', { type: 'search', placeholder: '输入设备名称或类型', 'aria-label': '查找设备', oninput: () => {
      const q = this.search.value.trim().toLowerCase()
      let n = 0
      for (const r of this.devRows.rows) {
        const hit = !q || `${r.d.name} ${r.d.id} ${T.registry.types[r.d.type]?.name}`.toLowerCase().includes(q)
        r.el.hidden = !hit
        if (hit) n++
      }
      none.hidden = n > 0
    } })
    return h('div.pop__devs', {}, this.search, list, none)
  }

  // ---- floors
  _floors() {
    const I = this.E.twin.interior
    this.floorBox = h('div.pop__floors')
    I.onChange(() => { this._syncFloors(); this.hud.sync() })
    return this.floorBox
  }

  _syncFloors() {
    const I = this.E.twin.interior
    const site = !I.views.values().next().value.finished
    const n = I.builtFloors()
    const key = `${n}/${I.active ? `${I.view.id}${I.floor}` : '-'}`
    if (key === this.floorKey) return
    this.floorKey = key
    if (!site) return this._syncBuildings()
    if (!n) return this.floorBox.replaceChildren(h('p.empty', { text: '还没有建好的楼层' }))
    fill(this.floorBox,
      h('div.floors', {}, ...Array.from({ length: n }, (_, i) => h(`button.chip${I.active && I.floor === i ? '.is-on' : ''}`, { onclick: () => I.enter(i) }, `${i + 1} 层`))),
      I.active ? h('button.btn', { onclick: () => I.exit() }, icon('close'), '回到室外') : null)
  }

  _syncBuildings() {
    const T = this.E.twin
    const I = T.interior
    const go = (id) => { this.pops.close(); this.E.director.stopAuto(); T.open(id) }
    fill(this.floorBox,
      h('div.blds', {}, ...I.buildings().map((b) => h(`button.bld${I.active && I.view.id === b.id ? '.is-on' : ''}`, { onclick: () => go(b.id) }, h('b', { text: b.name }), h('span', { text: `${b.floors} 层` })))),
      I.active ? h('button.btn', { onclick: () => T.leave() }, icon('close'), '回到室外') : h('p.pop__hint', { text: '也可以直接点场景里的楼' }))
  }

  // ---- time, weather, playback
  _time() {
    const E = this.E
    const c = E.clock
    this.playBtn = h('button.btn.btn--go', { onclick: () => this.togglePlay() })
    this.speed = chips(SPEEDS.filter((s) => s > 0).map((s) => [`${s}×`, s]), (s) => { this._rewind(); c.speed = s; this.sync() }, '播放速度')
    this.hours = chips(HOURS, (v) => { c.lockHour = v; this.hud.sync() }, '时段')
    this.sky = chips(Object.keys(WEATHERS).map((w) => [WEATHER_LABELS[w], w]), (w) => { E.weather.set(w); this.sync() }, '天气')
    this.slider = h('input.range', { type: 'range', min: c.dayStart, max: c.dayEnd + 0.999, step: 0.01, value: c.day, 'aria-label': E.building ? '施工进度时间轴' : '时间轴' })
    this.slider.addEventListener('input', () => E.jumpTo(+this.slider.value))
    this.slider.addEventListener('pointerdown', () => { this.dragging = true })
    for (const ev of ['pointerup', 'pointercancel', 'change']) this.slider.addEventListener(ev, () => { this.dragging = false })
    const marks = (E.scene.progress?.events || []).map((m) => h('button.mark', {
      style: { left: `${((m.day - c.dayStart) / (c.dayEnd + 1 - c.dayStart)) * 100}%` }, title: `第 ${Math.floor(m.day)} 天　${m.text}`, 'aria-label': m.text, onclick: () => E.jumpTo(m.day - 0.02)
    }))
    const days = (E.scene.timeline?.keyDays || []).map((d) => h('button.chip', { title: d.items?.join('、'), onclick: () => E.jumpTo(d.day) }, `第 ${Math.floor(d.day)} 天`))
    this.phase = h('span.pop__now')
    const row = (name, el) => h('div.field', {}, h('label', { text: name }), el)
    return h('div.pop__time', {},
      h('div.field', {}, this.playBtn, this.speed.el),
      h('div.field', {}, h('label', { text: E.building ? '进度' : '日期' }), h('div.line', {}, this.slider, h('div.marks', {}, ...marks)), this.phase),
      days.length ? row('关键日', h('div.chips', {}, ...days)) : null,
      row('时段', this.hours.el), row('天气', this.sky.el))
  }

  /** a schedule that ran to its end stops there; playing again starts it over */
  _rewind() {
    const c = this.E.clock
    if (!c.loop && c.day >= c.dayEnd + 0.998) this.E.jumpTo(c.dayStart)
  }

  togglePlay() {
    const c = this.E.clock
    if (c.speed === 0) { this._rewind(); c.speed = this._last || 1 }
    else { this._last = c.speed; c.speed = 0 }
    this.sync()
  }

  // ---- storyboards
  _boards() {
    const can = Recorder.supported()
    const seconds = (b) => Math.round(b.segments.reduce((a, s) => a + s.t, 0))
    const go = (b, rec) => { this.pops.close(); this.hud.playBoard(b, rec) }
    return h('div.pop__boards', {}, ...this.E.scene.storyboards.map((b) => h('div.board', {},
      h('div', {}, h('b', { text: b.name }), h('small', { text: `${seconds(b)} 秒，${b.segments.length} 个镜头` })),
      h('button.btn', { onclick: () => go(b, false) }, icon('play'), '播放'),
      can ? h('button.btn', { onclick: () => go(b, true) }, h('i.rec'), '录制') : null)))
  }

  sync() {
    const E = this.E
    for (const it of this.items) if (it.on) { const on = !!it.on(); it.btn.classList.toggle('is-on', on); it.btn.setAttribute('aria-pressed', String(on)) }
    const paused = E.clock.speed === 0
    if (paused !== this._paused) { this._paused = paused; this.playBtn.replaceChildren(icon(paused ? 'play' : 'pause'), paused ? '继续' : '暂停') }
    this.speed.mark(E.clock.speed)
    this.hours.mark(E.clock.lockHour)
    this.sky.mark(E.weather.current)
    this.shots.sync()
    const D = E.director
    const I = E.twin?.interior
    const follow = E.camera.shot?.type === 'follow' ? E.camera.shot.name : ''
    this.status.textContent = D.playing ? `正在播放：${D.board.name}`
      : E.camera.mode === 'walk' ? 'WASD 走动，按住鼠标拖动转头，Esc 退出'
        : I?.active ? (I.mode === 'stack' ? `${I.view.name}：点一层进去，Esc 回到室外` : `正在查看 ${I.floor + 1} 层，Esc 返回`)
          : D.auto ? '自动巡游中，拖动画面可停止' : follow ? `正在跟随：${follow}` : ''
    this.el.classList.toggle('is-playing', D.playing)
  }

  tick() {
    const E = this.E
    if (!this.dragging) this.slider.value = E.clock.day
    const b = E.building
    this.phase.textContent = `第 ${E.clock.wholeDay} 天${b ? `　${PHASE_CN[b.phase] || b.phase}` : ''}`
    if (E.twin && !this.search.closest('.pop').hidden) this.devRows.refresh()
    if (this.floorBox) this._syncFloors()
    this.sync()
  }
}
