// Furniture for everything but work: sofas, plants, counters, dining, sport, homes, lifts.
// Every piece stands at the cursor; +z is the side people stand or sit on.

import * as THREE from 'three'
import { sideChair, stool, monitor } from './furniture-work.js'

const WOOD = '#b98b5c'
const WOOD_D = '#8d633e'

export function sofa(b, w = 2, hex = '#6f7f86') {
  b.soft('cloth', hex, 0, 0.1, 0, w, 0.3, 0.86, 0.06)
  b.soft('cloth', hex, 0, 0.36, -0.34, w, 0.44, 0.2, 0.08)
  for (const s of [-1, 1]) b.soft('cloth', hex, s * (w / 2 - 0.09), 0.3, 0.02, 0.18, 0.3, 0.8, 0.07)
  const n = Math.max(1, Math.round((w - 0.4) / 0.75))
  const cw = (w - 0.4) / n
  for (let i = 0; i < n; i++) {
    const x = -(w - 0.4) / 2 + (i + 0.5) * cw
    b.soft('cloth', hex, x, 0.38, 0.06, cw - 0.03, 0.14, 0.62, 0.05)
    b.seat(x, 0.02, 0, 'sit', 0.35)
  }
}

export function coffeeTable(b, w = 1.1, d = 0.6) {
  b.box('wood', WOOD, 0, 0.34, 0, w, 0.04, d)
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('metal', '#4a5054', x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), 0.03, 0.34, 0.03)
  if (!b.low) { b.box('paint', '#e8e2d4', 0.2, 0.38, 0.05, 0.28, 0.02, 0.2); b.cyl('paint', '#d9583b', -0.25, 0.38, 0, 0.05, 0.12) }
}

/** seating group: sofa, two armchairs, low table on a rug */
export function sofaGroup(b, hex = '#6f7f86', rug = '#a89a86') {
  b.box('cloth', rug, 0, 0.022, 0.55, 3, 0.012, 2.4)
  b.place(0, -0.35, 0, () => sofa(b, 2.1, hex))
  b.place(0, 0.7, 0, () => coffeeTable(b))
  for (const s of [-1, 1]) b.place(s * 0.62, 1.7, Math.PI + s * 0.25, () => sofa(b, 0.95, '#c08a55'))
}

/** potted plant about h tall: bent leaves round a stem */
export function plant(b, rng, h = 1.5, pot = '#e8e6e0') {
  const r = 0.13 + h * 0.05
  b.cyl('paint', pot, 0, 0, 0, r * 0.8, h * 0.26, { r2: r })
  b.cyl('paint', '#4a3a2a', 0, h * 0.25, 0, r * 0.9, 0.012)
  const n = b.low ? 7 : 20
  for (let i = 0; i < n; i++) {
    const t = i / n
    const L = h * rng.range(0.3, 0.46) * (1 - t * 0.35)
    const w = L * 0.2
    const y = h * (0.26 + t * 0.42)
    b.place(0, 0, i * 2.4 + rng.range(-0.3, 0.3), () => {
      const lift = rng.range(0.45, 0.95)
      const p = [[0, y, 0], [0, y + L * lift, L * 0.55], [0, y + L * (lift - 0.18), L]]
      const hex = rng.pick(['#3f6b35', '#4d7d3c', '#5b8a45', '#355c2f'])
      const nrm = [0, 0.8, 0.6]
      b.quad('leaf', hex, [[-w * 0.3, p[0][1], p[0][2]], [w * 0.3, p[0][1], p[0][2]], [w, p[1][1], p[1][2]], [-w, p[1][1], p[1][2]]], nrm)
      b.quad('leaf', hex, [[-w, p[1][1], p[1][2]], [w, p[1][1], p[1][2]], [0.01, p[2][1], p[2][2]], [-0.01, p[2][1], p[2][2]]], nrm)
    })
  }
}

/** kitchen counter along x with sink, coffee machine, fridge */
export function pantryCounter(b, len) {
  b.box('paint', '#eceae4', 0, 0, 0, len, 0.86, 0.6)
  b.box('paint', '#4a4e52', 0, 0.86, 0, len + 0.02, 0.04, 0.64)
  const n = Math.round(len / 0.6)
  for (let i = 1; i < n; i++) b.box('paint', '#c7c4bc', -len / 2 + (i * len) / n, 0.06, 0.301, 0.008, 0.78, 0.004)
  b.box('metal', '#aab1b5', -len * 0.2, 0.895, 0, 0.5, 0.012, 0.38)
  b.cyl('metal', '#c3c9cc', -len * 0.2, 0.9, -0.2, 0.015, 0.28, { seg: 8 })
  b.box('paint', '#2b2f34', len * 0.12, 0.9, -0.05, 0.36, 0.4, 0.4)
  b.picture('screen', 'dash', len * 0.12, 1.14, 0.152, 0.2, 0.1)
  b.box('paint', '#dfe3e5', len * 0.32, 0.9, -0.05, 0.45, 0.28, 0.34)
}

export function fridge(b) {
  b.box('paint', '#d3d8da', 0, 0, 0, 0.75, 1.8, 0.7)
  b.picture('print', 'fridge', 0, 0.02, 0.356, 0.73, 1.76)
}

export function vending(b) {
  b.box('paint', '#5a6670', 0, 0, 0, 0.95, 1.85, 0.8)
  b.picture('print', 'vend', 0, 0.02, 0.405, 0.92, 1.8)
}

/** high round table with stools */
export function barTable(b, rng) {
  b.cyl('wood', WOOD, 0, 1.0, 0, 0.36, 0.035, { seg: 20 })
  b.cyl('metal', '#555c61', 0, 0, 0, 0.03, 1, { seg: 8 })
  b.cyl('metal', '#555c61', 0, 0, 0, 0.26, 0.02)
  for (let i = 0; i < 3; i++) b.place(0, 0, i * 2.1 + rng.range(-0.2, 0.2), () => {
    b.cyl('cloth', '#c08a55', 0, 0.7, 0.62, 0.17, 0.05)
    b.cyl('metal', '#80878c', 0, 0, 0.62, 0.02, 0.7, { seg: 6 })
    if (i < 2) b.place(0, 0.86, Math.PI, () => b.seat(0, 0, 0, 'talk', 0.45))
  })
}

/** dining table for four or six with its chairs, long side along x */
export function diningSet(b, rng, { seats = 4, hex = '#d98f4e' } = {}) {
  const w = seats * 0.36
  b.box('paint', '#f1eee7', 0, 0.71, 0, w, 0.035, 0.8)
  for (const s of [-1, 1]) b.box('metal', '#555c61', s * (w / 2 - 0.12), 0, 0, 0.05, 0.71, 0.5)
  for (let i = 0; i < seats / 2; i++) for (const s of [1, -1]) {
    const x = (i - (seats / 2 - 1) / 2) * 0.68
    b.place(x, s * 0.62, s > 0 ? Math.PI : 0, () => { sideChair(b, hex); b.seat(0, 0, 0, 'sit', 0.55) })
    if (!b.low && rng.chance(0.55)) { b.box('paint', '#c9683c', x, 0.746, s * 0.2, 0.36, 0.012, 0.26); b.cyl('paint', '#fbfbf8', x - 0.06, 0.757, s * 0.2, 0.08, 0.035, { r2: 0.095 }) }
  }
}

/** serving line along x: glass-fronted counter with trays, customers on +z */
export function servingLine(b, rng, len) {
  b.box('metal', '#b9c0c4', 0, 0, 0, len, 0.84, 0.8)
  b.box('metal', '#8d959a', 0, 0.74, 0.55, len, 0.04, 0.3)
  for (let x = -len / 2 + 0.4; x < len / 2 - 0.2; x += 0.62) {
    b.box('paint', '#5d6468', x, 0.84, 0, 0.54, 0.03, 0.6)
    b.box('paint', rng.pick(['#c9683c', '#5b8a45', '#e2c26a', '#8c3f2a', '#e9dcc0', '#d9583b']), x, 0.86, 0, 0.48, 0.03, 0.54)
  }
  b.quad('glass', '#ffffff', [[-len / 2, 0.9, 0.38], [len / 2, 0.9, 0.38], [len / 2, 1.35, 0.2], [-len / 2, 1.35, 0.2]], [0, 0.4, 0.9])
  b.box('lamp', '#ffffff', 0, 1.36, 0, len - 0.1, 0.04, 0.12)
  for (let x = -len / 2 + 1; x < len / 2 - 0.6; x += 2.1) { b.place(x, -0.75, 0, () => b.seat(0, 0, 0, 'talk', 0.8)); b.place(x + 0.5, 1.05, Math.PI, () => b.seat(0, 0, 0, 'idle', 0.7)) }
}

/** kitchen block: ranges with an extraction hood */
export function cooker(b, len) {
  b.box('metal', '#aab1b5', 0, 0, 0, len, 0.85, 0.9)
  for (let x = -len / 2 + 0.45; x < len / 2 - 0.2; x += 0.8) { b.cyl('paint', '#2b2f34', x, 0.85, 0, 0.26, 0.04); if (Math.round(x * 10) % 3) b.cyl('metal', '#8d959a', x, 0.89, 0, 0.2, 0.18, { r2: 0.24 }) }
  b.box('metal', '#c3c9cc', 0, 2.0, 0, len + 0.1, 0.32, 1.0)
  for (const s of [-1, 1]) b.box('metal', '#8d959a', s * (len / 2), 0.85, -0.4, 0.05, 1.2, 0.05)
  b.place(0, 0.85, Math.PI, () => b.seat(0, 0, 0, 'inspect', 0.9))
}

export function treadmill(b) {
  b.box('paint', '#2b2f34', 0, 0.06, 0, 0.75, 0.12, 1.7)
  b.box('cloth', '#1c1f22', 0, 0.18, 0.05, 0.5, 0.01, 1.4)
  for (const s of [-1, 1]) b.box('metal', '#8d959a', s * 0.34, 0.18, -0.7, 0.05, 1.05, 0.06)
  b.box('paint', '#2b2f34', 0, 1.16, -0.72, 0.74, 0.08, 0.2)
  b.place(0, -0.68, 0, () => b.picture('screen', 'tv', 0, 0, 0, 0.34, 0.22), 1.24)
  b.place(0, 0.1, Math.PI, () => b.seat(0, 0, 0, 'run', 0.6), 0.19)
}

export function dumbbells(b, len) {
  for (const [y, z] of [[0.35, 0.1], [0.75, -0.1]]) {
    b.box('metal', '#4a5054', 0, y, z, len, 0.04, 0.34)
    for (let x = -len / 2 + 0.15; x < len / 2 - 0.1; x += 0.24) { b.cyl('paint', '#22262a', x, y + 0.04, z - 0.11, 0.065, 0.08, { lie: true, seg: 8 }); b.cyl('paint', '#22262a', x, y + 0.04, z + 0.05, 0.065, 0.08, { lie: true, seg: 8 }) }
  }
  for (const s of [-1, 1]) b.box('metal', '#4a5054', s * len / 2, 0, 0, 0.05, 0.85, 0.4)
}

export function pingpong(b) {
  b.box('paint', '#1f5f8f', 0, 0.72, 0, 2.74, 0.04, 1.52)
  b.box('paint', '#f4f6f7', 0, 0.761, 0, 2.7, 0.002, 0.02)
  b.box('paint', '#e9eef0', 0, 0.76, 0, 0.02, 0.15, 1.7)
  for (const x of [-0.95, 0.95]) for (const z of [-0.55, 0.55]) b.box('metal', '#4a5054', x, 0, z, 0.05, 0.72, 0.05)
  for (const s of [-1, 1]) b.place(s * 1.9, 0, -s * Math.PI / 2, () => b.seat(0, 0, 0, 'point', 0.8))
}

/** one-room flat, entrance on +z, window on -z: bath and kitchen by the door, bed by the window */
export function flat(b, rng, w, d) {
  const hw = w / 2, hd = d / 2
  const linen = rng.pick(['#7d93a6', '#b7a58c', '#8a9a83', '#b88a7a'])
  // bathroom
  b.box('wall', '#f0eee9', hw - 1.75, 0, hd - 0.95, 0.09, 1.5, 1.8)
  b.box('wall', '#f0eee9', hw - 0.4, 0, hd - 1.85, 0.8, 1.5, 0.09)
  b.place(hw - 0.45, hd - 1.35, 0, () => toilet(b))
  b.box('paint', '#f7f8f8', hw - 1.35, 0.55, hd - 1.55, 0.5, 0.18, 0.42)
  b.quad('glass', '#ffffff', [[hw - 1.7, 0, hd - 0.85], [hw - 0.1, 0, hd - 0.85], [hw - 0.1, 1.5, hd - 0.85], [hw - 1.7, 1.5, hd - 0.85]], [0, 0, 1])
  // kitchenette
  b.place(-hw + 0.35, hd - 1.15, Math.PI / 2, () => pantryCounter(b, 1.7))
  b.place(-hw + 0.42, hd - 2.45, Math.PI / 2, () => fridge(b))
  // bed, wardrobe, sofa, desk
  b.place(hw - 1.1, -hd + 1.05, -Math.PI / 2, () => bed(b, linen))
  b.box('wood', WOOD_D, hw - 0.35, 0, 0.2, 0.6, 1.9, 1.0)
  b.box('cloth', '#b9ad9b', -hw + 1.5, 0.022, -hd + 1.7, 1.9, 0.012, 1.7)
  b.place(-hw + 0.55, -hd + 1.7, Math.PI / 2, () => sofa(b, 1.6, rng.pick(['#6f7f86', '#a0775a', '#77876f'])))
  b.place(-hw + 1.6, -hd + 1.7, Math.PI / 2, () => coffeeTable(b, 0.8, 0.5))
  b.place(-hw + 0.7, -hd + 0.4, 0, () => plant(b, rng, 1.1))
  b.place(0.1, hd - 2.4, 0, () => { b.box('wood', WOOD, 0, 0.71, 0, 1, 0.035, 0.7); b.box('metal', '#555c61', 0, 0, 0, 0.08, 0.71, 0.4); b.place(0, 0.55, Math.PI, () => { sideChair(b, '#d9c7a8'); b.seat(0, 0, 0, 'sit', 0.4) }) })
}

export function bed(b, linen = '#7d93a6') {
  b.box('wood', WOOD_D, 0, 0, -1.02, 1.6, 0.95, 0.06)
  b.box('wood', WOOD, 0, 0, 0, 1.56, 0.26, 2.0)
  b.soft('cloth', '#f3f1ec', 0, 0.26, 0, 1.5, 0.2, 1.95, 0.06)
  b.soft('cloth', linen, 0, 0.4, 0.32, 1.56, 0.1, 1.35, 0.05)
  for (const s of [-1, 1]) b.soft('cloth', '#fbfaf7', s * 0.38, 0.46, -0.72, 0.62, 0.13, 0.4, 0.06)
}

export function toilet(b) {
  b.soft('paint', '#f7f8f8', 0, 0, 0.12, 0.38, 0.4, 0.52, 0.09)
  b.soft('paint', '#f7f8f8', 0, 0.36, -0.2, 0.4, 0.42, 0.18, 0.04)
}

export function basins(b, n) {
  b.box('paint', '#4a4e52', 0, 0.78, 0, n * 0.8, 0.05, 0.5)
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.8; b.cyl('paint', '#fafbfb', x, 0.83, 0.02, 0.17, 0.1, { r2: 0.2 }); b.cyl('metal', '#c3c9cc', x, 0.83, -0.19, 0.014, 0.22, { seg: 6 }) }
}

/** washing machine or dryer */
export function washer(b) {
  b.box('paint', '#eef0f0', 0, 0, 0, 0.62, 0.9, 0.62)
  b.place(0, 0.31, 0, () => { b.mesh('paint', '#3a4046', DISC(), 0, 0.44, 0.005); b.mesh('paint', '#8fb6c4', DISC(0.15), 0, 0.44, 0.012) })
}

/** reception desk, visitors on +z, staff behind */
export function reception(b, w = 4.4) {
  b.box('paint', '#e6e0d4', 0, 0, 0.3, w, 1.08, 0.12)
  b.box('wood', WOOD, 0, 1.08, 0.24, w + 0.1, 0.05, 0.42)
  b.box('lamp', '#ffffff', 0, 0.12, 0.365, w - 0.3, 0.03, 0.012)
  for (const s of [-1, 1]) b.box('paint', '#e6e0d4', s * (w / 2 - 0.06), 0, -0.1, 0.12, 1.08, 0.8)
  b.box('paint', '#d3d0c8', 0, 0.72, -0.15, w - 0.3, 0.04, 0.6)
  for (const s of [-1, 1]) {
    b.place(s * w * 0.24, 0.02, Math.PI, () => monitor(b, 'mail', 0.5), 0.76)
    b.place(s * w * 0.24, -0.8, 0, () => { stool(b); b.seat(0, 0, 0, 'talk', 0.9) })
  }
}

/** row of speed gates along x, walking direction z */
export function gates(b, n) {
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * 0.95
    b.soft('metal', '#c3c9cc', x, 0, 0, 0.24, 0.98, 1.5, 0.05)
    b.box('lamp', '#ffffff', x, 0.985, 0.4, 0.08, 0.012, 0.3)
    if (i < n) for (const s of [-1, 1]) b.quad('glass', '#ffffff', [[x + 0.475 + s * 0.02, 0.2, 0], [x + 0.475 + s * 0.34, 0.2, 0], [x + 0.475 + s * 0.34, 0.9, 0], [x + 0.475 + s * 0.02, 0.9, 0]], [0, 0, 1])
  }
}

/** exhibition plinth with a model under glass */
export function exhibit(b, rng) {
  b.box('paint', '#f3f3f0', 0, 0, 0, 1.1, 0.85, 1.1)
  const k = rng.int(0, 2)
  if (k === 0) for (let i = 0; i < 7; i++) b.box('paint', rng.pick(['#dfe5e8', '#9fb6c4', '#c9d3da']), rng.range(-0.38, 0.38), 0.85, rng.range(-0.38, 0.38), 0.13, rng.range(0.12, 0.5), 0.13)
  else if (k === 1) { b.soft('paint', '#c43b33', 0, 0.93, 0, 0.85, 0.16, 0.36, 0.07); b.soft('paint', '#22262a', -0.04, 1.05, 0, 0.42, 0.12, 0.31, 0.05) } else { b.cyl('metal', '#c9a24a', 0, 0.85, 0, 0.18, 0.4, { r2: 0.08 }); b.ball('metal', '#d9b65a', 0, 1.33, 0, 0.13) }
  b.box('glass', '#ffffff', 0, 0.86, 0, 1.04, 0.72, 1.04)
}

/** lift front: steel frame, two door leaves, call panel; +z is the landing */
export function liftDoor(b) {
  b.box('metal', '#aab1b5', 0, 0, -0.06, 1.5, 2.4, 0.1)
  for (const s of [-1, 1]) b.box('metal', '#d3d8da', s * 0.29, 0.02, 0.005, 0.565, 2.12, 0.05)
  b.box('paint', '#1b1f23', 0, 2.2, 0.0, 0.5, 0.13, 0.02)
  b.place(0, 0.02, 0, () => b.box('lamp', '#ffb547', 0, 0.04, 0, 0.16, 0.05, 0.012), 2.2)
  b.box('paint', '#22262a', 0.9, 1.0, -0.02, 0.1, 0.24, 0.03)
}

/** dog-leg stair filling w x d, landing on -z */
export function stairs(b, w, d) {
  const n = 10
  const run = (d - 1.2) / n
  for (let i = 0; i < n; i++) {
    b.box('paint', '#b4b7b6', -w / 4, 0, d / 2 - (i + 0.5) * run, w / 2 - 0.1, 0.16 * (i + 1), run)
    if (i * 0.16 < 0.9) b.box('paint', '#9fa3a3', w / 4, 0, d / 2 - (i + 0.5) * run, w / 2 - 0.1, 0.04, run)
  }
  b.box('metal', '#c9a227', 0, 0.9, 0.5, 0.05, 0.05, d - 1.4)
  for (let i = 0; i < 5; i++) b.box('metal', '#8d959a', 0, 0, d / 2 - 0.3 - i * ((d - 1.6) / 4), 0.03, 0.92, 0.03)
}

const discs = new Map()
/** flat round face towards +z */
function DISC(r = 0.21) {
  if (!discs.has(r)) discs.set(r, new THREE.CircleGeometry(r, 20))
  return discs.get(r)
}
