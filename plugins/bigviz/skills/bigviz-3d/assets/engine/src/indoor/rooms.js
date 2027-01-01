// Furnishing: one function per room type. Rooms are furnished in their own frame: origin =
// room centre, w along x, d along z, +z = the side towards the corridor (door), -z = window.

import { createRng } from '../core/rng.js'
import * as W from './furniture-work.js'
import * as L from './furniture-life.js'
import * as P from './furniture-plant.js'

const PI = Math.PI
/** turn of the room frame: which way the corridor lies */
const TURN = { s: 0, n: PI, e: PI / 2, w: -PI / 2 }
const spread = (n, step) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step)
const fit = (len, step, pad = 0) => Math.max(0, Math.floor((len - pad) / step))

/** rows of desk islands with aisles between them, cupboards under the window */
function office({ b, w, d, rng }) {
  const n = Math.min(4, fit(w - 1.2, 1.4))
  if (d < 3.3 || n < 1) return b.place(0, -d / 2 + 0.7, PI, () => W.workplace(b, rng))
  const cols = Math.max(1, fit(w - 0.6, n * 1.4 + 1.3))
  const rows = Math.max(1, fit(d - 0.3, 3.4))
  const accent = rng.pick(['#33404d', '#3f5a6b', '#2f4f4a', '#6b5b4f'])
  for (const z of spread(rows, (d - 0.3) / rows)) for (const x of spread(cols, (w - 0.6) / cols)) b.place(x, z, 0, () => W.island(b, rng, n, accent))
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1]]) b.place(x * (w / 2 - 0.35), z * (d / 2 - 0.35), 0, () => L.plant(b, rng, rng.range(1.1, 1.6)))
  if (w > 9) b.place(-w / 2 + 0.4, d / 2 - 0.5, PI / 2, () => W.printer(b))
}

function manager({ b, w, d, rng }) {
  b.box('cloth', '#8b8172', 0, 0.022, 0, Math.min(3.4, w - 0.8), 0.01, Math.min(3, d - 1))
  b.place(0.2, d > 4.4 ? -d / 2 + 2.2 : -0.2, PI, () => W.managerDesk(b, rng))
  b.place(-w / 2 + 0.35, 0.2, PI / 2, () => W.bookcase(b, Math.min(2.6, d - 1.6), 1.8))
  if (w > 5.4) { b.place(w / 2 - 0.7, 0.3, -PI / 2, () => L.sofa(b, 1.9, '#5d6a72')); b.place(w / 2 - 1.7, 0.3, PI / 2, () => L.coffeeTable(b, 0.9, 0.5)) }
  b.place(w / 2 - 0.4, -d / 2 + 0.4, 0, () => L.plant(b, rng, 1.5))
}

function meeting({ b, w, d, rng }, big = false) {
  const along = w >= d
  const L0 = Math.max(w, d), D0 = Math.min(w, d)
  b.place(0, 0, along ? 0 : PI / 2, () => {
    W.meetingTable(b, rng, Math.max(1.8, Math.min(big ? 7.5 : 4.2, L0 - 3)), { deep: Math.min(big ? 1.6 : 1.2, D0 - 2.4), wood: big ? '#8d633e' : '#b98b5c' })
    b.place(-L0 / 2 + 0.35, 0, PI / 2, () => W.bigScreen(b, big ? 'slide' : rng.pick(['slide', 'chart']), big ? 2.4 : 1.7))
    if (big) {
      for (const s of [-1, 1]) b.place(-L0 / 2 + 0.5, s * (D0 / 2 - 0.45), 0, () => L.plant(b, rng, 1.4))
      b.place(-L0 / 2 + 1.1, 1.2, PI / 2, () => b.seat(0, 0, 0, 'talk', 0.8))
    } else if (D0 > 4) b.place(0, -D0 / 2 + 0.3, 0, () => W.whiteboard(b, 1.6))
  })
}

function pantry({ b, w, d, rng }) {
  const along = w >= d
  const len = along ? w : d
  const back = along ? -d / 2 : -w / 2
  b.place(0, 0, along ? 0 : PI / 2, () => {
    b.place(0, back + 0.35, 0, () => L.pantryCounter(b, Math.min(4, len - 1.8)))
    b.place(-len / 2 + 0.5, back + 0.4, 0, () => L.fridge(b))
    b.place(len / 2 - 0.6, back + 0.45, 0, () => L.vending(b))
    for (const x of spread(Math.max(1, fit(len, 2.4)), 2.4)) b.place(x, back + 2.5, 0, () => L.barTable(b, rng))
  })
}

function lounge({ b, w, d, rng }) {
  const along = w >= d
  const len = along ? w : d, dep = along ? d : w
  b.place(0, 0, along ? 0 : PI / 2, () => {
    for (const x of spread(Math.max(1, fit(len, 3.9)), 3.9)) b.place(x, -dep / 2 + 0.95, 0, () => L.sofaGroup(b, rng.pick(['#6f7f86', '#5d7a78', '#8a7a66']), rng.pick(['#a89a86', '#8fa0a3'])))
    for (const s of [-1, 1]) b.place(s * (len / 2 - 0.4), -dep / 2 + 0.4, 0, () => L.plant(b, rng, 1.7))
  })
}

function cafe({ b, w, d, rng }) {
  const along = w >= d
  const len = along ? w : d, dep = along ? d : w
  b.place(0, 0, along ? 0 : PI / 2, () => {
    b.place(-len / 2 + 2.1, -dep / 2 + 0.45, 0, () => { L.pantryCounter(b, 3.4); b.place(0, 0.9, 0, () => { b.box('wood', '#b98b5c', 0, 0, 0, 3.4, 1.05, 0.45); b.box('lamp', '#ffffff', 0, 0.98, 0.23, 3.2, 0.03, 0.01) }); b.seat(0.4, 0.5, 0, 'talk', 0.95) })
    for (const x of spread(Math.max(1, fit(len - 3.6, 2.2)), 2.2)) for (const z of dep > 5.2 ? [-dep / 2 + 1.3, dep / 2 - 1.5] : [0]) b.place(x + 1.9, z, 0, () => L.diningSet(b, rng, { seats: 2, hex: '#7a8f86' }))
    b.place(len / 2 - 0.4, -dep / 2 + 0.4, 0, () => L.plant(b, rng, 1.7))
  })
}

/** ground floor: speed gates before the lift hall, reception, seats, plants, feature wall */
function lobby({ b, w, d, rng }) {
  b.place(-w * 0.22, -d / 2 + (d > 5 ? 2.6 : 1.7), PI, () => { L.reception(b, 4.2); b.box('wood', '#9a6d45', 0, 0, -1.6, 5, 1.9, 0.12) })
  b.place(0, d / 2 - 1, 0, () => { L.gates(b, 4); for (const x of [-0.5, 0.5, 1.4]) b.seat(x, rng.range(-2, 2.2), rng.chance(0.5) ? PI : 0, 'idle', 0.6) })
  b.place(w * 0.3, -d / 2 + 1.1, 0, () => L.sofaGroup(b))
  for (const x of [-w / 2 + 0.6, w / 2 - 0.6, -1.9, 1.9]) b.place(x, -d / 2 + 0.6, 0, () => L.plant(b, rng, 2.1))
  b.place(w / 2 - 0.5, d / 2 - 1.6, -PI / 2, () => W.bigScreen(b, 'map', 2.2, 0.6))
  b.place(-w / 2 + 1, d / 2 - 1.6, PI, () => b.seat(0, 0, PI, 'radio', 0.95))
}

function control({ b, w, d, rng }) {
  b.place(0, -d / 2 + 0.55, 0, () => W.videoWall(b, rng, Math.max(2, Math.min(7, fit(w, 1.4, 1))), d > 5 ? 3 : 2))
  const n = Math.max(1, Math.min(5, fit(w, 1.9, 0.8)))
  b.place(0, d > 7 ? -0.6 : 0.5, 0, () => W.console3(b, rng, n))
  if (d > 7) b.place(0, 2.4, 0, () => W.console3(b, rng, Math.max(1, n - 1)))
  if (d > 7) b.place(w / 2 - 1.4, -0.4, PI * 0.8, () => b.seat(0, 0, 0, 'clipboard', 0.9))
}

function server({ b, w, d, rng }) {
  const rows = Math.max(1, fit(d - 1, 2.3))
  const n = Math.max(2, fit(w - 2.6, 0.62))
  for (const [i, z] of spread(rows, (d - 0.6) / rows).entries()) b.place(0, z, i % 2 ? PI : 0, () => W.racks(b, n))
  for (const s of [-1, 1]) b.place(s * (w / 2 - 0.5), -d / 2 + 0.7, s < 0 ? PI / 2 : -PI / 2, () => { b.box('paint', '#e4e7e8', 0, 0, 0, 0.9, 1.95, 0.8); b.picture('screen', 'dash', 0, 1.3, 0.405, 0.3, 0.2) })
  b.place(w / 2 - 0.9, d / 2 - 0.8, rng.range(2, 4), () => b.seat(0, 0, 0, 'clipboard', 0.7))
}

function power({ b, w, d }) {
  b.place(0, -d / 2 + 0.55, 0, () => W.switchgear(b, Math.max(2, fit(w - 0.6, 0.82))))
  if (d > 4.6) b.place(0, d / 2 - 1.5, PI, () => W.switchgear(b, Math.max(1, fit(w - 2.6, 0.82)), { h: 1.5, hex: '#aebbc1' }))
  b.place(w * 0.2, 0.2, PI, () => b.seat(0, 0, 0, 'clipboard', 0.5))
}

function lab({ b, w, d, rng }, clean = false) {
  const rows = Math.max(1, fit(d - 1.4, 2.6))
  for (const z of spread(rows, 2.6)) b.place(0.3, z + 0.3, 0, () => W.labBench(b, rng, Math.max(1.6, w - 2.8)))
  if (clean) for (const x of spread(Math.max(1, fit(w - 1, 1.6)), 1.6)) b.place(x, -d / 2 + 0.5, 0, () => W.fumeHood(b))
  b.place(-w / 2 + 0.35, 0, PI / 2, () => W.cabinets(b, Math.min(3, d - 1.6), { h: 1.7 }))
}

/** test pieces on stands with instruments round them */
function proto({ b, w, d, rng }) {
  for (const x of spread(Math.max(1, fit(w - 1, 3.1)), 3.1)) b.place(x, 0.2, 0, () => {
    b.box('paint', '#e0b52a', 0, 0.021, 0, 2.3, 0.003, 1.9)
    b.box('paint', '#8f9a9f', 0, 0.024, 0, 2.15, 0.003, 1.75)
    b.box('paint', '#3a4046', 0, 0, 0, 1.5, 0.5, 0.9)
    b.soft('paint', rng.pick(['#c43b33', '#dfe3e4', '#2f5d8c']), 0, 0.5, 0, 1.3, 0.5, 0.7, 0.1)
    b.cyl('metal', '#aab1b5', -0.3, 1, 0, 0.12, 0.4)
    b.place(1.45, 0.2, -PI / 2, () => { b.box('paint', '#dfe3e4', 0, 0, 0, 0.6, 0.95, 0.5); b.place(0, 0, 0, () => W.monitor(b, 'chart', 0.5), 0.95) })
    b.seat(0.3, 1.35, PI, rng.pick(['clipboard', 'inspect']), 0.75)
  })
  b.place(0, -d / 2 + 0.35, 0, () => W.cabinets(b, w - 1.2, { h: 1 }))
}

function expo({ b, w, d, rng }) {
  const along = w >= d
  const len = along ? w : d, dep = along ? d : w
  b.place(0, 0, along ? 0 : PI / 2, () => {
    b.place(0, -dep / 2 + 0.5, 0, () => W.videoWall(b, rng, Math.max(2, Math.min(6, fit(len - 5, 1.4))), 2))
    for (const x of spread(Math.max(1, fit(len - 1, 2.8)), 2.8)) b.place(x, 0.5, 0, () => { L.exhibit(b, rng); b.seat(rng.range(-0.4, 0.4), 1.15, PI, rng.pick(['idle', 'point', 'photo']), 0.45) })
    for (const s of [-1, 1]) b.place(s * (len / 2 - 1.1), -dep / 2 + 0.5, 0, () => W.bigScreen(b, 'dash', 1.5, 0.9))
  })
}

function gym({ b, w, d, rng }) {
  for (const x of spread(Math.max(2, fit(w * 0.55, 1.2)), 1.2)) b.place(x - w * 0.18, -d / 2 + 1.3, 0, () => L.treadmill(b))
  b.place(w / 2 - 2, -d / 2 + 0.6, 0, () => L.dumbbells(b, 2.6))
  for (const x of [0, 1.7]) b.place(w / 2 - 2.8 + x, d / 2 - 1.6, 0, () => { b.soft('cloth', '#22262a', 0, 0.38, 0, 0.32, 0.1, 1.2, 0.04); b.box('metal', '#6a7075', 0, 0, 0, 0.08, 0.38, 1) })
  for (const x of spread(4, 1.1)) b.box('cloth', rng.pick(['#4b8fb0', '#7a6aa8', '#5b8a45']), x - w * 0.2, 0.022, d / 2 - 1.5, 0.7, 0.012, 1.7)
  b.place(-w * 0.2, d / 2 - 1.5, 0, () => b.seat(0, 0, 0, 'cheer', 0.7))
}

function games({ b, w, d, rng }) {
  const along = w >= d
  const len = along ? w : d
  b.place(0, 0, along ? 0 : PI / 2, () => { for (const x of spread(Math.max(1, fit(len, 5.2)), 5.2)) b.place(x, 0, 0, () => L.pingpong(b)) })
  b.place(w / 2 - 0.4, -d / 2 + 0.4, 0, () => L.plant(b, rng, 1.4))
}

function reading({ b, w, d, rng }) {
  b.place(0, -d / 2 + 0.3, 0, () => W.bookcase(b, w - 0.8, 1.9))
  b.place(-w / 2 + 0.3, 0.5, PI / 2, () => W.bookcase(b, Math.max(1.2, d - 2.4), 1.9))
  for (const x of spread(Math.max(1, fit(w - 1.6, 3)), 3)) b.place(x + 0.4, 0.5, 0, () => L.diningSet(b, rng, { seats: 6, hex: '#8a7a66' }))
}

/** tables between two aisles; the last row faces the window */
function dining({ b, w, d, rng }) {
  const cols = Math.max(1, fit(w - 0.6, 2.4))
  const rows = Math.max(1, fit(d - 0.6, 2.35))
  const hex = rng.pick(['#d98f4e', '#7a8f86', '#c9b38a'])
  for (const z of spread(rows, (d - 0.4) / rows)) for (const x of spread(cols, (w - 0.4) / cols)) b.place(x, z, 0, () => L.diningSet(b, rng, { hex }))
  for (const s of [-1, 1]) b.place(s * (w / 2 - 0.35), -d / 2 + 0.35, 0, () => L.plant(b, rng, 1.4))
}

function kitchen({ b, w, d, rng }) {
  b.place(0, d / 2 - 0.7, 0, () => L.servingLine(b, rng, Math.max(2, w - 3.4)))
  b.place(0, -d / 2 + 0.6, 0, () => { for (const x of spread(Math.max(1, fit(w - 1, 4)), 4)) b.place(x, 0, 0, () => L.cooker(b, 3.2)) })
  if (d > 4.8) b.box('metal', '#c3c9cc', 0, 0, -0.35, w * 0.6, 0.85, 0.8)
}

function security({ b, w, d, rng }) {
  control({ b, w, d, rng })
  b.place(w / 2 - 0.4, 0.4, -PI / 2, () => W.switchgear(b, 2, { h: 1.7, hex: '#b0322b' }))
}

function store({ b, w, d, rng }) {
  b.place(0, -d / 2 + 0.4, 0, () => P.shelf(b, rng, Math.max(1, w - 0.5)))
  if (w > 3) b.place(-w / 2 + 0.4, 0.2, PI / 2, () => P.shelf(b, rng, Math.max(1, d - 1.6)))
}

function mail({ b, w, d, rng }) {
  b.place(0, -d / 2 + 0.35, 0, () => W.cabinets(b, w - 0.8, { h: 1.8, hex: '#4d7fa8' }))
  b.place(w / 2 - 0.5, 0.2, -PI / 2, () => P.shelf(b, rng, Math.min(2.6, d - 1.4), 1.8))
  b.place(-0.4, 0.5, 0, () => { b.box('wood', '#b98b5c', 0, 0, 0, 1.8, 0.95, 0.7); b.box('paint', '#c59a6b', 0.4, 0.95, 0, 0.4, 0.28, 0.3); b.seat(0, -0.75, 0, 'talk', 0.8) })
}

function laundry({ b, w, d }) {
  for (const x of spread(Math.max(2, fit(w - 0.6, 0.72)), 0.72)) { b.place(x, -d / 2 + 0.4, 0, () => L.washer(b)); b.place(x, -d / 2 + 0.4, 0, () => L.washer(b), 0.93) }
  b.box('wood', '#b98b5c', 0, 0.42, 0.5, w * 0.5, 0.05, 0.45)
  b.place(0.4, 0.5, 0, () => b.seat(0, 0, 0, 'phone', 0.6))
}

function wc({ b, w, d }) {
  const n = Math.max(1, fit(w - 0.4, 1))
  for (const x of spread(n, 1)) {
    b.place(x, -d / 2 + 0.45, 0, () => L.toilet(b))
    b.box('paint', '#6f8791', x + 0.5, 0.12, -d / 2 + 0.75, 0.03, 1.35, 1.4)
  }
  b.box('paint', '#6f8791', -(n * 1) / 2, 0.12, -d / 2 + 0.75, 0.03, 1.35, 1.4)
  b.place(w / 2 - 0.35, d / 2 - 0.75, -PI / 2, () => L.basins(b, 1))
}

function compressor({ b, w, d }) {
  for (const x of spread(Math.max(1, fit(w - 0.8, 3.1)), 3.1)) b.place(x, -0.4, 0, () => P.compressor(b))
  for (const x of spread(Math.max(1, fit(w - 2, 1.7)), 1.7)) b.place(x, -d / 2 + 1, 0, () => P.tank(b))
  b.place(0, 0.7, 0, () => P.pipe(b, w - 1, 2.7, { hex: '#4d8fc4' }))
  b.place(1, d / 2 - 2.2, PI, () => b.seat(0, 0, 0, 'clipboard', 0.9))
}

function chiller({ b, w, d }) {
  for (const x of spread(Math.max(1, fit(w - 1, 4.4)), 4.4)) b.place(x, -d / 2 + 2, 0, () => P.chiller(b))
  for (const x of spread(Math.max(2, fit(w - 2, 1.8)), 1.8)) b.place(x, 1.6, PI / 2, () => P.pump(b))
  b.place(0, 0.4, 0, () => P.pipe(b, w - 0.8, 2.6))
  b.place(0, 0.85, 0, () => P.pipe(b, w - 0.8, 2.6, { hex: '#3f7fb0' }))
  b.place(-1.5, d / 2 - 2, PI, () => b.seat(0, 0, 0, 'inspect', 0.8))
}

function racking({ b, w, d, rng }) {
  const rows = Math.max(1, fit(d - 0.4, 3.4))
  for (const z of spread(rows, (d - 1.2) / Math.max(1, rows - 0.4))) b.place(0, z, 0, () => P.palletRack(b, rng, Math.max(1, fit(w - 1, 2.7)), 4))
}

function receiving({ b, w, d, rng }) {
  for (const x of spread(Math.max(2, fit(w - 3, 1.7)), 1.7)) if (rng.chance(0.7)) b.place(x, -d / 2 + 1, 0, () => P.pallet(b, rng))
  b.box('paint', '#e0b52a', 0, 0.021, 0.4, w - 1.5, 0.003, 0.1)
  for (const x of [-w * 0.3, w * 0.12]) b.place(x, d / 2 - 1.4, rng.range(-1, 1), () => { P.palletTruck(b); b.seat(0, -0.95, 0, 'idle', 0.9) })
  b.place(w * 0.3, 0.9, PI * 0.7, () => b.seat(0, 0, 0, 'clipboard', 1))
}

const FURNISH = {
  office, manager, meeting, pantry, lounge, cafe, lobby, control, server, lab, proto, expo, gym, games, reading, dining, kitchen, security, store, mail, laundry, wc, compressor, chiller, racking, receiving, power,
  ups: power,
  boardroom: (o) => meeting(o, true),
  clean: (o) => lab(o, true),
  privateDining: ({ b, rng }) => L.diningSet(b, rng, { seats: 6, hex: '#8c3f3a' }),
  riser: ({ b, w, d }) => b.place(-w / 2 + 0.4, 0, PI / 2, () => W.switchgear(b, Math.max(1, fit(d - 0.4, 0.82)), { h: 1.7 })),
  stairs: ({ b, w, d }) => L.stairs(b, w - 0.2, d - 0.3),
  flat: ({ b, w, d, rng }) => L.flat(b, rng, w, d),
  shaft: () => {}
}

/** landing doors along the open side of a lift shaft */
function lifts(b, r) {
  const side = r.lift
  const vertical = side === 'e' || side === 'w'
  const len = vertical ? r.d : r.w
  const off = (vertical ? r.w : r.d) / 2
  b.place(r.x, r.z, TURN[side], () => {
    for (const u of spread(Math.max(1, fit(len, 2.1)), 2.1)) b.place(u, off - 0.06, 0, () => L.liftDoor(b))
    b.box('wall', '#d9d6ce', 0, 0, off - 0.2, len, 2.5, 0.1)
  })
}

/** furnish every room of a plan; people's places end up in `b.seats` */
export function furnish(b, plan, seed = 1) {
  for (const [i, r] of plan.rooms.entries()) {
    const rng = createRng(seed * 131 + i * 17 + 3)
    b.room = r.key
    if (r.lift) { lifts(b, r); continue }
    const turn = r.door ? TURN[r.door] : 0
    const swap = Math.abs(Math.sin(turn)) > 0.5
    b.place(r.x, r.z, turn, () => FURNISH[r.type]?.({ b, w: swap ? r.d : r.w, d: swap ? r.w : r.d, rng }))
  }
  b.room = null
}
