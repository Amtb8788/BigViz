// One finished floor as geometry: slab, floor finishes, partitions with doors, the four
// facade sides (whole, or cut down to a sill where the camera looks in) and the furniture.

import { Batch } from './batch.js'
import { wallsOf, doorOf, DOOR_W } from './plan.js'
import { furnish } from './rooms.js'

/** height of partitions on an opened floor (low enough to look over) and in a stack */
const CUT = 1.55
const FULL = 2.7
export const SLAB = 0.3

const TINT = { blue: ['#4a525a', '#93a5b2'], green: ['#48514e', '#8fa8a0'], silver: ['#6c7177', '#b6bec4'] }
/** facade sides in the order front, right, back, left: normal and turn */
export const SIDES = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]]

/** pieces along a facade of length L: bay by bay from the left end */
const bays = (L, bay) => { const n = Math.max(1, Math.round(L / bay)); return Array.from({ length: n }, (_, i) => [-L / 2 + ((i + 0.5) * L) / n, L / n]) }

/**
 * Facade looks. Drawn with the cursor in the middle of the side, +z = outside.
 * top = clear height, cut = only the part below the view of an opened floor.
 */
const FACADES = {
  curtain(b, L, top, cut, { tint = 'blue' }) {
    const [dark, frame] = TINT[tint]
    b.box('metal', dark, 0, 0, -0.1, L, 0.24, 0.2)
    const h = cut ? 0.95 : top
    b.box('clearPane', '#ffffff', 0, 0.24, -0.1, L, h - 0.24, 0.02)
    for (const [x, w] of bays(L, 1.5)) b.box('metal', frame, x - w / 2, 0, -0.02, 0.07, h, 0.18)
    b.box('metal', frame, 0, h - 0.05, -0.08, L, 0.06, 0.1)
    if (!cut) b.box('metal', dark, 0, top - 0.32, -0.12, L, 0.32, 0.14)
  },
  ribbon(b, L, top, cut) {
    b.box('metal', '#c9ccc8', 0, 0, -0.12, L, cut ? 0.6 : 0.95, 0.2)
    if (cut) return
    b.box('clearPane', '#ffffff', 0, 0.95, -0.1, L, top - 1.5, 0.02)
    b.box('metal', '#c9ccc8', 0, top - 0.55, -0.12, L, 0.55, 0.2)
    for (const [x, w] of bays(L, 3)) b.box('metal', '#5f6568', x - w / 2, 0.95, -0.08, 0.07, top - 1.5, 0.12)
  },
  punched(b, L, top, cut, { wall = '#cdbfa8' }) {
    if (cut) return b.box('wall', wall, 0, 0, -0.14, L, 0.6, 0.24)
    for (const [x, w] of bays(L, 3.3)) {
      b.box('wall', wall, x, 0, -0.14, w, 0.55, 0.24)
      b.box('wall', wall, x, 2.4, -0.14, w, top - 2.4, 0.24)
      for (const s of [-1, 1]) b.box('wall', wall, x + s * (w / 2 - 0.27), 0.55, -0.14, 0.54, 1.85, 0.24)
      b.box('clearPane', '#ffffff', x, 0.55, -0.12, w - 1.08, 1.85, 0.02)
      for (const s of [-1, 0, 1]) b.box('metal', '#e4e2dc', x + s * (w / 2 - 0.57), 0.55, -0.1, 0.06, 1.85, 0.07)
    }
  },
  clad(b, L, top, cut) {
    b.box('wall', '#8f8c86', 0, 0, -0.12, L, cut ? 0.5 : 1, 0.24)
    if (cut) return
    b.box('wall', '#c6cacd', 0, 1, -0.1, L, top - 1, 0.16)
    for (const [x, w] of bays(L, 0.5)) b.box('wall', '#b4b9bd', x - w / 2, 1, -0.19, 0.06, top - 1, 0.03)
    for (const [x, w] of bays(L, 6)) b.box('metal', '#5f6f7c', x - w / 2, 0, -0.3, 0.24, top, 0.24)
  },
  pavilion(b, L, top, cut) {
    b.box('clearPane', '#ffffff', 0, 0, -0.1, L, cut ? 0.95 : top, 0.02)
    for (const [x, w] of bays(L, 2)) b.box('metal', '#b7bec4', x - w / 2, 0, -0.06, 0.08, cut ? 0.98 : top, 0.12)
    b.box('metal', '#b7bec4', 0, cut ? 0.95 : top - 0.12, -0.06, L, 0.1, 0.12)
  }
}

function facadeSide(b, i, { W, D, top, look }, cut) {
  const [nx, nz, turn] = SIDES[i]
  b.place((nx * W) / 2, (nz * D) / 2, turn, () => FACADES[look.style || 'curtain'](b, nx ? D : W, top, cut, look))
}

/** wall piece between two points on a line, standing on the floor */
function wallPiece(b, w, h, t, mat, hex, y = 0) {
  const L = w.b - w.a
  const u = (w.a + w.b) / 2
  if (w.axis === 'x') b.box(mat, hex, u, y, w.at, L, h, t)
  else b.box(mat, hex, w.at, y, u, t, h, L)
}

function partitions(b, plan, H) {
  for (const w of wallsOf(plan)) {
    const L = w.b - w.a
    if (!w.glass) {
      wallPiece(b, w, H, 0.12, 'wall', w.core ? '#d9d6ce' : '#efede7')
      wallPiece(b, w, 0.02, 0.125, 'paint', '#8a9298', H)
      wallPiece(b, w, 0.09, 0.14, 'paint', '#7d8488', 0.01)
      continue
    }
    wallPiece(b, w, H - 0.12, 0.03, 'glass', '#ffffff', 0.08)
    wallPiece(b, w, 0.08, 0.07, 'metal', '#50585e')
    wallPiece(b, w, 0.05, 0.07, 'metal', '#50585e', H - 0.04)
    // frosted band at eye height
    wallPiece(b, w, 0.22, 0.034, 'paint', '#dfe9ec', 0.98)
    const n = Math.max(1, Math.round(L / 1.6))
    for (let i = 0; i <= n; i++) {
      const u = w.a + (L * i) / n
      if (w.axis === 'x') b.box('metal', '#50585e', u, 0, w.at, 0.05, H, 0.07)
      else b.box('metal', '#50585e', w.at, 0, u, 0.07, H, 0.05)
    }
  }
}

/** every closed room gets a leaf standing ajar */
function doors(b, plan, H) {
  for (const r of plan.rooms) {
    const d = doorOf(plan, r)
    if (!d) continue
    const x = d.axis === 'x' ? d.u : d.at
    const z = d.axis === 'x' ? d.at : d.u
    b.place(x, z, d.axis === 'x' ? 0 : Math.PI / 2, () => {
      b.place(-DOOR_W / 2, 0, r.door === 's' || r.door === 'w' ? 1.15 : -1.15, () => {
        if (r.glass) { b.box('glass', '#ffffff', DOOR_W / 2, 0.02, 0, DOOR_W - 0.06, H - 0.06, 0.03); b.box('metal', '#50585e', DOOR_W - 0.12, 0.8, 0, 0.03, 0.5, 0.08) } else { b.box('wood', '#a4764c', DOOR_W / 2, 0.02, 0, DOOR_W - 0.06, H - 0.04, 0.045); b.box('metal', '#c3c9cc', DOOR_W - 0.16, 0.98, 0, 0.12, 0.03, 0.12) }
      })
      for (const s of [-1, 1]) b.box('metal', '#8a9298', (s * DOOR_W) / 2, 0, 0, 0.05, H, 0.14)
    })
  }
}

/** all that stays the same for a floor in a stack and an opened one */
function plate(b, plan, H) {
  const { W, D } = plan
  b.box('paint', '#b9b6ae', 0, -SLAB, 0, W, SLAB, D)
  b.box('paint', '#8f959a', 0, -SLAB, 0, W + 0.12, 0.1, D + 0.12)
  for (const r of plan.rooms) b.floor(r.finish, r)
  if (plan.corridor) for (const r of plan.corridor.rects) b.floor(plan.corridor.finish, r)
  partitions(b, plan, H)
  doors(b, plan, H)
}

/**
 * @param {object} plan planLevel()
 * @param {{ h: number, look: { style: string, tint?: string, wall?: string }, seed?: number }} o h = floor to floor
 * @returns {{ parts: object[], sides: { full: object[], cut: object[] }[], seats: object[] }}
 */
export function openFloor(plan, { h, look, seed = 1 }) {
  const b = new Batch()
  plate(b, plan, CUT)
  furnish(b, plan, seed)
  const o = { W: plan.W, D: plan.D, top: h - SLAB, look }
  const side = (i, cut) => { const s = new Batch(); facadeSide(s, i, o, cut); return s.build() }
  return { parts: b.build(), seats: b.seats, sides: SIDES.map((_, i) => ({ full: side(i, false), cut: side(i, true) })) }
}

/** the same floor for a stack: coarse furniture, whole facade, ceiling lights; one part list */
export function stackFloor(plan, { h, look, seed = 1 }) {
  const b = new Batch({ low: true })
  plate(b, plan, Math.min(FULL, h - SLAB))
  furnish(b, plan, seed)
  const top = h - SLAB
  for (let i = 0; i < 4; i++) facadeSide(b, i, { W: plan.W, D: plan.D, top, look }, false)
  for (let z = -plan.D / 2 + 1.8; z < plan.D / 2 - 1; z += 3) b.box('lamp', '#ffffff', 0, top - 0.06, z, plan.W - 2.4, 0.04, 0.14)
  return b.build()
}
