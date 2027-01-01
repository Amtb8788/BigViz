// Small charts without a chart library: donut ring (SVG), ranked bars (DOM), hourly bars +
// line and sparkline (canvas). They only redraw when their data or size changes.

import { h } from './dom.js'
import { LEVEL_COLORS } from '../twin/bindings.js'
import { DAY_START, sinceStart } from '../twin/history.js'

const NS = 'http://www.w3.org/2000/svg'
const svg = (tag, attrs) => {
  const el = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}

/** Donut with a number in the middle */
export class RingChart {
  constructor(label) {
    this.arcs = svg('g', { transform: 'rotate(-90 50 50)' })
    const s = svg('svg', { viewBox: '0 0 100 100', class: 'ring__svg', 'aria-hidden': 'true' })
    s.append(svg('circle', { cx: 50, cy: 50, r: 47, class: 'ring__ticks', pathLength: 120 }), svg('circle', { cx: 50, cy: 50, r: 38, class: 'ring__track' }), this.arcs)
    this.num = h('b')
    this.cap = h('span', { text: label })
    this.el = h('div.ring', {}, s, h('div.ring__mid', {}, this.num, this.cap))
  }

  /** @param {{ v: number, color: string }[]} parts  @param {string} text centre value */
  set(parts, text) {
    if (this.num.textContent !== text) this.num.textContent = text
    const key = parts.map((p) => p.v).join()
    if (key === this.key) return
    this.key = key
    const total = parts.reduce((a, p) => a + p.v, 0)
    const shown = parts.filter((p) => p.v > 0)
    const gap = shown.length > 1 ? 1.2 : 0
    let at = 0
    this.arcs.replaceChildren(...shown.map((p) => {
      const len = (p.v / total) * 100
      const c = svg('circle', { cx: 50, cy: 50, r: 38, class: 'ring__arc', pathLength: 100, stroke: p.color, 'stroke-dasharray': `${Math.max(0.6, len - gap)} 100`, 'stroke-dashoffset': -at })
      at += len
      return c
    }))
  }
}

/** Ranked list with bars. rows: [{ name, n, color?, text?, onclick? }] */
export function rankRows(rows, { numbered = true, max } = {}) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.n))
  return rows.map((r, i) => h(r.onclick ? 'button.rank' : 'div.rank', r.onclick ? { onclick: r.onclick } : {},
    numbered ? h(`i.rank__no${i < 3 ? '.is-top' : ''}`, { text: i + 1 }) : null,
    h('span.rank__name', { text: r.name }),
    h('b.rank__n', { text: r.text ?? r.n }),
    h('span.rank__bar', {}, h('i', { style: { width: `${Math.min(100, (r.n / top) * 100)}%`, background: r.color || '' } }))
  ))
}

/** canvas backing store follows its CSS size; returns the 2D context in CSS pixels */
function fit(c) {
  const k = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.round(c.clientWidth * k)
  const hh = Math.round(c.clientHeight * k)
  if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh }
  const g = c.getContext('2d')
  g.setTransform(k, 0, 0, k, 0, 0)
  g.clearRect(0, 0, c.clientWidth, c.clientHeight)
  return g
}

/** slot 0..23 -> '06:00' .. '05:00' */
const clock = (i) => `${String((i + DAY_START) % 24).padStart(2, '0')}:00`

/** Alarms per hour: bars = today, line = yesterday; hover shows one hour */
export class HourChart {
  constructor() {
    this.canvas = h('canvas.hours__cv', { role: 'img', 'aria-label': '每小时告警数：柱为今日，线为昨日' })
    this.tip = h('div.hours__tip')
    this.tip.hidden = true
    this.el = h('div.hours', {}, this.canvas, this.tip)
    this.hover = -1
    this.canvas.addEventListener('pointermove', (e) => this._hover(e.offsetX))
    this.canvas.addEventListener('pointerleave', () => this._hover(-1))
  }

  /** Slots start at 06:00 (see twin/history.js).
   *  @param {number[]} today 24 counts @param {number[]} before 24 counts @param {number} hour current hour */
  set(today, before, hour) {
    this.data = { today, before, now: Math.floor(sinceStart(hour)) }
    const key = [today, before, this.data.now, this.canvas.clientWidth, this.canvas.clientHeight].join('|')
    if (key === this.key) return
    this.key = key
    this._draw()
  }

  /** plot area in CSS pixels; `f` is the axis font size, which follows the size of the screen */
  _area() {
    const c = this.canvas
    const f = parseFloat(getComputedStyle(c).fontSize) || 10
    return { f, x0: f * 2.4, y0: f * 0.8, w: c.clientWidth - f * 2.8, hh: c.clientHeight - f * 2.6 }
  }

  _hover(x) {
    if (!this.data) return
    const { x0, w } = this._area()
    const i = x < 0 ? -1 : Math.max(0, Math.min(23, Math.floor((x - x0) / (w / 24))))
    if (i === this.hover) return
    this.hover = i
    this.tip.hidden = i < 0
    if (i >= 0) {
      const { today, before, now } = this.data
      this.tip.textContent = `${clock(i)}　今日 ${i > now ? '—' : today[i]}　昨日 ${before[i]}`
    }
    this._draw()
  }

  _draw() {
    const c = this.canvas
    if (!c.clientWidth || !c.clientHeight) return
    const g = fit(c)
    const { today, before, now } = this.data
    const W = c.clientWidth
    const H = c.clientHeight
    const { f, x0, y0, w, hh } = this._area()
    const top = Math.max(4, Math.ceil(Math.max(...today, ...before) / 4) * 4)
    const x = (i) => x0 + (i + 0.5) * (w / 24)
    const y = (v) => y0 + hh - (v / top) * hh
    g.font = `${f}px system-ui, sans-serif`
    g.fillStyle = 'rgba(170, 205, 232, 0.75)'
    g.strokeStyle = 'rgba(110, 175, 225, 0.16)'
    g.textAlign = 'right'
    for (let k = 0; k <= 4; k++) {
      const v = (top / 4) * k
      g.fillText(String(v), x0 - 6, y(v) + 3)
      g.beginPath(); g.moveTo(x0, Math.round(y(v)) + 0.5); g.lineTo(W - 4, Math.round(y(v)) + 0.5); g.stroke()
    }
    g.textAlign = 'center'
    for (let i = 0; i < 24; i += 4) g.fillText(clock(i), Math.max(x0 + f * 1.2, x(i)), H - f * 0.4)
    const grad = g.createLinearGradient(0, y0, 0, y0 + hh)
    grad.addColorStop(0, '#6fe3ff')
    grad.addColorStop(1, 'rgba(32, 120, 220, 0.25)')
    const bw = Math.max(3, (w / 24) * 0.5)
    for (let i = 0; i <= now; i++) {
      g.fillStyle = i === this.hover ? '#d6f7ff' : grad
      if (today[i]) g.fillRect(x(i) - bw / 2, y(today[i]), bw, y0 + hh - y(today[i]))
    }
    g.strokeStyle = '#ffb547'
    g.lineWidth = 1.6
    g.lineJoin = 'round'
    g.beginPath()
    before.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))))
    g.stroke()
    g.lineWidth = 1
  }
}

/** tiny line with warn / alarm guide lines */
export function sparkline(c, data, spec, color) {
  if (data.length < 2 || !c.clientWidth) return
  const g = fit(c)
  const W = c.clientWidth
  const H = c.clientHeight
  const guides = [[spec.warn, LEVEL_COLORS.warn], [spec.alarm, LEVEL_COLORS.critical], [spec.warnLow, LEVEL_COLORS.warn]]
  let lo = Math.min(...data)
  let hi = Math.max(...data)
  const span = hi - lo
  for (const [t] of guides) if (t != null && t > lo - span && t < hi + span) { lo = Math.min(lo, t); hi = Math.max(hi, t) }
  if (hi - lo < 1e-6) { hi += 1; lo -= 1 }
  const y = (v) => H - 2 - ((v - lo) / (hi - lo)) * (H - 4)
  g.setLineDash([2, 3])
  for (const [t, col] of guides) {
    if (t == null || t < lo || t > hi) continue
    g.strokeStyle = col
    g.beginPath(); g.moveTo(0, y(t)); g.lineTo(W, y(t)); g.stroke()
  }
  g.setLineDash([])
  g.strokeStyle = color
  g.lineWidth = 1.5
  g.beginPath()
  data.forEach((v, i) => { const x = (i / (data.length - 1)) * W; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)) })
  g.stroke()
  g.lineWidth = 1
}
