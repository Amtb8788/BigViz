// Furniture for work: desks, meeting tables, control desks, racks, laboratory benches.
// Every piece stands at the cursor; +z is the side people stand or sit on.

const DARK = '#2b2f34'
const TOP = '#e9e5dc'
const FRAME = '#c4c9cc'
const CLOTHS = ['#33404d', '#3f5a6b', '#53606b', '#6b5b4f', '#2f4f4a']

/** task chair, sitter faces +z */
export function chair(b, hex = '#33404d') {
  b.soft('cloth', hex, 0, 0.43, 0, 0.5, 0.09, 0.48, 0.04)
  b.soft('cloth', hex, 0, 0.58, -0.25, 0.46, 0.5, 0.07, 0.035)
  b.cyl('metal', '#6d7378', 0, 0.12, 0, 0.03, 0.31, { seg: 8 })
  if (b.low) return b.cyl('paint', DARK, 0, 0.05, 0, 0.27, 0.05, { seg: 6 })
  for (let i = 0; i < 5; i++) b.place(0, 0, (i * Math.PI * 2) / 5, () => b.box('paint', DARK, 0, 0.07, 0.15, 0.045, 0.04, 0.3))
  for (const s of [-1, 1]) { b.box('paint', DARK, s * 0.27, 0.64, 0.02, 0.05, 0.03, 0.28); b.box('paint', DARK, s * 0.27, 0.46, -0.05, 0.03, 0.18, 0.05) }
}

/** four-legged side chair */
export function sideChair(b, hex = '#c9bda8') {
  b.soft('cloth', hex, 0, 0.42, 0, 0.46, 0.06, 0.45, 0.03)
  b.soft('cloth', hex, 0, 0.5, -0.21, 0.44, 0.4, 0.05, 0.025)
  for (const x of [-0.19, 0.19]) for (const z of [-0.18, 0.18]) b.box('metal', '#5a6065', x, 0, z, 0.03, 0.42, 0.03)
}

/** flat screen on a foot, picture towards +z */
export function monitor(b, cell, w = 0.62) {
  const h = w * 0.58
  b.box('paint', DARK, 0, 0.17, -0.02, w, h, 0.03)
  b.picture('screen', cell, 0, 0.185, 0, w - 0.03, h - 0.03)
  b.box('metal', '#8a9095', 0, 0, -0.05, 0.05, 0.24, 0.03)
  b.box('metal', '#8a9095', 0, 0, -0.02, 0.24, 0.012, 0.18)
}

const WORK = ['code', 'sheet', 'chart', 'mail', 'code', 'sheet']

/** one work place 1.4 x 0.7 m; the user sits on +z and looks to -z */
export function workplace(b, rng, { hex = CLOTHS[0] } = {}) {
  b.box('paint', TOP, 0, 0.71, 0, 1.38, 0.035, 0.7)
  for (const x of [-0.66, 0.66]) b.box('metal', FRAME, x, 0, 0, 0.04, 0.71, 0.6)
  b.place(rng.range(-0.12, 0.12), -0.16, 0, () => monitor(b, rng.pick(WORK)), 0.745)
  if (rng.chance(0.45)) b.place(0.48, -0.1, -0.5, () => monitor(b, rng.pick(WORK), 0.46), 0.745)
  b.box('paint', '#e3e5e6', 0, 0.745, 0.14, 0.42, 0.018, 0.13)
  if (!b.low) {
    b.box('paint', DARK, 0.3, 0.745, 0.15, 0.06, 0.025, 0.1)
    if (rng.chance(0.6)) b.box('paint', '#fafafa', -0.46, 0.745, 0.06, 0.21, 0.008 + rng.range(0, 0.03), 0.29)
    if (rng.chance(0.5)) b.cyl('paint', rng.pick(['#d9583b', '#f4f1ea', '#2f8f8b', '#e0b23c']), 0.55, 0.745, 0.12, 0.04, 0.09, { seg: 10 })
    b.box('paint', '#d5d8d9', -0.44, 0, -0.05, 0.4, 0.58, 0.5)
  }
  const turn = rng.range(-0.35, 0.35)
  b.place(rng.range(-0.1, 0.1), 0.72, Math.PI + turn, () => {
    chair(b, hex)
    b.seat(0, -0.02, 0, 'sit')
  })
}

/** two rows of work places back to back with a low screen between them, long side along x */
export function island(b, rng, n, hex = rng.pick(CLOTHS)) {
  const half = ((n - 1) * 1.4) / 2
  for (let i = 0; i < n; i++) {
    b.place(-half + i * 1.4, 0.37, 0, () => workplace(b, rng, { hex }))
    b.place(-half + i * 1.4, -0.37, Math.PI, () => workplace(b, rng, { hex }))
  }
  b.box('cloth', '#8fa4ad', 0, 0.74, 0, n * 1.4 - 0.04, 0.34, 0.03)
}

/** executive desk with return, visitor chairs and a cupboard wall behind */
export function managerDesk(b, rng) {
  b.box('wood', '#a4764c', 0, 0.7, 0, 1.9, 0.05, 0.9)
  b.box('wood', '#8d633e', 0, 0, -0.32, 1.7, 0.7, 0.03)
  for (const x of [-0.88, 0.88]) b.box('wood', '#8d633e', x, 0, 0, 0.05, 0.7, 0.82)
  b.box('wood', '#a4764c', -1.25, 0.6, 0.55, 0.55, 0.05, 1.5)
  b.box('wood', '#8d633e', -1.25, 0, 0.9, 0.5, 0.6, 0.7)
  b.place(0.2, -0.12, 0, () => monitor(b, rng.pick(WORK), 0.68), 0.75)
  b.box('paint', '#e3e5e6', 0.2, 0.75, 0.2, 0.42, 0.018, 0.13)
  b.place(0, 0.95, Math.PI, () => { chair(b, '#26282b'); b.seat(0, -0.02, 0, 'sit') })
  for (const x of [-0.5, 0.5]) b.place(x, -1.05, 0, () => { sideChair(b, '#5a6b78'); b.seat(0, 0, 0, 'sit', 0.25) })
}

/** meeting table along x with chairs on both sides (and the heads when long enough) */
export function meetingTable(b, rng, len, { deep = 1.2, wood = '#b98b5c' } = {}) {
  b.box('wood', wood, 0, 0.71, 0, len, 0.045, deep)
  for (const s of [-1, 1]) b.box('metal', '#5f666b', s * (len / 2 - 0.5), 0, 0, 0.08, 0.71, deep * 0.55)
  b.box('paint', DARK, 0, 0.756, 0, Math.min(1.2, len * 0.3), 0.008, 0.16)
  const n = Math.max(2, Math.floor(len / 0.75))
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const x = -len / 2 + (len * (i + 0.5)) / n
    b.place(x, s * (deep / 2 + 0.34), s > 0 ? Math.PI : 0, () => { chair(b, '#3c464f'); b.seat(0, -0.02, 0, 'sit') })
    if (!b.low && rng.chance(0.4)) b.box('paint', '#fbfbfa', x, 0.757, s * (deep / 2 - 0.22), 0.21, 0.006, 0.29)
    if (!b.low && rng.chance(0.4)) b.cyl('paint', '#eef1f2', x + 0.2, 0.757, s * (deep / 2 - 0.2), 0.035, 0.1, { seg: 8 })
  }
  if (len > 3.4) b.place(len / 2 + 0.4, 0, -Math.PI / 2, () => { chair(b, '#3c464f'); b.seat(0, -0.02, 0, 'sit') })
}

/** big screen on a stand, picture towards +z */
export function bigScreen(b, cell, w = 2, y = 0.75) {
  const h = w * 0.56
  b.box('paint', '#15181b', 0, y, -0.04, w, h, 0.06)
  b.picture('screen', cell, 0, y + 0.03, 0, w - 0.06, h - 0.06)
  for (const s of [-1, 1]) b.box('metal', '#6a7075', s * w * 0.3, 0, -0.05, 0.06, y, 0.05)
  b.box('metal', '#6a7075', 0, 0, -0.02, w * 0.75, 0.04, 0.45)
}

export function whiteboard(b, w = 1.8) {
  b.box('metal', '#aeb5b9', 0, 0.75, -0.03, w, 1.15, 0.03)
  b.picture('print', 'board', 0, 0.78, 0, w - 0.06, 1.09)
  for (const s of [-1, 1]) b.box('metal', '#8a9095', s * (w / 2 - 0.1), 0, -0.03, 0.04, 0.75, 0.04)
}

/** row of closed cupboards, h tall, along x */
export function cabinets(b, len, { h = 1.1, hex = '#dfe2e1' } = {}) {
  const n = Math.max(1, Math.round(len / 0.9))
  const w = len / n
  b.box('paint', hex, 0, 0, 0, len, h, 0.42)
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * w
    b.box('paint', '#eef0ef', x, 0.06, 0.215, w - 0.03, h - 0.1, 0.012)
    b.box('metal', '#7f868b', x + w / 2 - 0.09, h * 0.5, 0.235, 0.02, 0.14, 0.02)
  }
}

export function bookcase(b, len, h = 1.9) {
  const n = Math.max(1, Math.round(len / 1.1))
  const w = len / n
  b.box('wood', '#8d633e', 0, 0, -0.03, len, h, 0.3)
  for (let i = 0; i < n; i++) b.picture('print', 'books', -len / 2 + (i + 0.5) * w, 0.08, 0.125, w - 0.05, h - 0.14)
}

export function printer(b) {
  b.box('paint', '#dfe2e3', 0, 0, 0, 0.62, 0.72, 0.6)
  b.box('paint', '#3a4046', 0, 0.72, 0, 0.6, 0.26, 0.56)
  b.box('paint', '#f3f4f4', 0.1, 0.98, 0, 0.34, 0.03, 0.4)
  b.place(-0.18, 0.24, 0, () => b.picture('screen', 'mail', 0, 0, 0, 0.16, 0.1), 0.98)
}

/** server racks along x; fronts face +z */
export function racks(b, n) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.62
    b.box('paint', '#1d2125', x, 0, 0, 0.6, 2.05, 1.05)
    b.picture('screen', 'rack', x, 0.06, 0.53, 0.54, 1.94)
    b.box('metal', '#50575c', x, 0.02, -0.53, 0.52, 1.98, 0.01)
  }
  b.box('metal', '#8d959a', 0, 2.2, 0, n * 0.62, 0.05, 0.4)
}

/** switchgear / battery cupboards along x */
export function switchgear(b, n, { h = 2, hex = '#c9ced1' } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.82
    b.box('paint', hex, x, 0.08, 0, 0.8, h, 0.7)
    b.picture('print', 'panel', x, 0.1 + h * 0.42, 0.356, 0.72, h * 0.52)
    b.box('paint', '#3a4046', x, 0, 0, 0.8, 0.08, 0.7)
  }
  b.box('paint', '#e0b52a', 0, 0.022, 0.95, n * 0.82, 0.004, 0.08)
}

/** control desk for `n` operators with three screens each */
export function console3(b, rng, n) {
  const w = 1.9
  for (let i = 0; i < n; i++) b.place((i - (n - 1) / 2) * w, 0, 0, () => {
    b.box('paint', '#d3d8da', 0, 0.7, 0.05, w - 0.02, 0.045, 0.85)
    b.box('paint', '#39424a', 0, 0, -0.25, w - 0.02, 0.7, 0.3)
    b.box('paint', '#39424a', 0, 0.745, -0.32, w - 0.02, 0.1, 0.1)
    for (const s of [-1, 0, 1]) b.place(s * 0.58, -0.18 + Math.abs(s) * 0.09, -s * 0.32, () => monitor(b, rng.pick(['dash', 'cams', 'map', 'chart']), 0.56), 0.745)
    b.box('paint', '#22272b', 0, 0.746, 0.2, 0.44, 0.018, 0.14)
    b.place(0, 0.85, Math.PI, () => { chair(b, '#26282b'); b.seat(0, -0.02, 0, 'sit', 0.9) })
  })
}

/** video wall of nx x ny cells, picture towards +z, standing on a plinth */
export function videoWall(b, rng, nx, ny = 2, w = 1.4) {
  const h = w * 0.56
  b.box('paint', '#23282d', 0, 0, -0.2, nx * w + 0.2, 0.6 + ny * h + 0.1, 0.34)
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) b.picture('screen', rng.pick(['map', 'dash', 'cams', 'dash', 'map']), (i - (nx - 1) / 2) * w, 0.6 + j * h, -0.02, w - 0.02, h - 0.02)
}

/** double-sided laboratory bench along x with shelf, glassware and instruments */
export function labBench(b, rng, len) {
  b.box('paint', '#eceff0', 0, 0, 0, len, 0.82, 1.3)
  b.box('paint', '#3b4349', 0, 0.82, 0, len + 0.06, 0.045, 1.42)
  b.box('metal', '#b5bcc0', 0, 1.28, 0, len - 0.2, 0.03, 0.3)
  b.box('metal', '#b5bcc0', 0, 1.6, 0, len - 0.2, 0.03, 0.3)
  for (const x of [-len / 2 + 0.12, 0, len / 2 - 0.12]) b.box('metal', '#9aa2a7', x, 0.865, 0, 0.05, 0.77, 0.05)
  const glass = ['#7fc4d8', '#e7b04c', '#d96a5a', '#8dc48a', '#e9eef0']
  for (let x = -len / 2 + 0.35; x < len / 2 - 0.2; x += b.low ? 0.5 : 0.2) for (const y of [1.31, 1.63]) if (rng.chance(0.75)) b.cyl('paint', rng.pick(glass), x, y, rng.range(-0.08, 0.08), rng.range(0.03, 0.055), rng.range(0.1, 0.22), { seg: 8 })
  for (let x = -len / 2 + 0.6; x < len / 2 - 0.4; x += 1.15) for (const s of [1, -1]) b.place(x, s * 0.42, s > 0 ? 0 : Math.PI, () => {
    const k = rng.int(0, 3)
    if (k === 0) microscope(b)
    else if (k === 1) monitor(b, rng.pick(['chart', 'dash', 'sheet']), 0.5)
    else if (k === 2) { b.box('paint', '#f2f4f4', 0, 0, 0, 0.5, 0.36, 0.42); b.picture('screen', 'dash', -0.1, 0.18, 0.212, 0.2, 0.12) } else { b.cyl('glass', '#cfe6ee', 0, 0, 0, 0.09, 0.24); b.cyl('paint', '#7fc4d8', 0, 0.01, 0, 0.08, 0.1) }
    if (rng.chance(0.5)) b.place(0, 0.78, Math.PI, () => { stool(b); b.seat(0, 0, 0, 'sit', 0.5) }, -0.865)
    else b.place(0, 0.62, Math.PI, () => b.seat(0, 0, 0, 'clipboard', 0.35), -0.865)
  }, 0.865)
}

export function microscope(b) {
  b.box('paint', '#e8eaea', 0, 0, 0, 0.2, 0.04, 0.26)
  b.box('paint', '#e8eaea', 0, 0.04, -0.09, 0.08, 0.3, 0.07)
  b.box('paint', '#34393d', 0, 0.12, 0.02, 0.16, 0.02, 0.16)
  b.cyl('paint', '#34393d', 0, 0.26, 0.03, 0.035, 0.2, { seg: 8 })
}

export function stool(b, hex = '#3c464f') {
  b.cyl('cloth', hex, 0, 0.44, 0, 0.18, 0.06)
  b.cyl('metal', '#80878c', 0, 0.04, 0, 0.025, 0.4, { seg: 6 })
  b.cyl('metal', '#80878c', 0, 0, 0, 0.2, 0.035)
}

/** fume cupboard, sash towards +z */
export function fumeHood(b) {
  b.box('paint', '#e9ecec', 0, 0, 0, 1.5, 0.86, 0.85)
  b.box('paint', '#dfe3e4', 0, 0.86, -0.36, 1.5, 1.35, 0.12)
  for (const s of [-1, 1]) b.box('paint', '#dfe3e4', s * 0.71, 0.86, 0, 0.08, 1.35, 0.85)
  b.box('paint', '#c9cfd2', 0, 1.95, 0, 1.5, 0.28, 0.85)
  b.quad('glass', '#ffffff', [[-0.66, 1.2, 0.4], [0.66, 1.2, 0.4], [0.66, 1.95, 0.4], [-0.66, 1.95, 0.4]], [0, 0, 1])
  b.cyl('metal', '#aab1b5', 0, 2.23, -0.1, 0.14, 0.3)
}
