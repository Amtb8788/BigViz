// Room layout of one finished floor, in building-local metres (origin = plate centre, +z =
// front). Pure functions, no three.js: rooms, circulation, partition walls with door gaps.

import { ROOMS, TOWER_USES, BAR_USES, HALL_USES } from './uses.js'

const EPS = 0.01
/** distance from the outer face to the inner face of the facade */
export const SKIN = 0.3
export const DOOR_W = 1.05

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** @returns {{ x:number, z:number, w:number, d:number }} centre and size of a corner rect */
const rect = (x0, z0, x1, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 })
const has = (r, x, z, pad = 0) => Math.abs(x - r.x) <= r.w / 2 + pad && Math.abs(z - r.z) <= r.d / 2 + pad

class Plan {
  constructor(W, D, title) {
    this.W = W
    this.D = D
    this.title = title
    this.rooms = []
    this.halls = []
  }

  room(key, type, r, extra = {}) {
    const T = ROOMS[type]
    this.rooms.push({ key, type, name: T.name, kind: 'room', open: !!T.open, glass: !!T.glass, finish: T.finish, ...r, ...extra })
  }

  /** a piece of the corridor: all pieces of a floor are one place in the twin tree */
  hall(r) {
    this.halls.push(r)
  }
}

/** divide a run a..b between types by weight -> [[type, from, to]] */
function share(types, a, b) {
  const sum = types.reduce((n, t) => n + ROOMS[t].k, 0)
  let at = a
  return types.map((t, i) => {
    const to = i === types.length - 1 ? b : at + ((b - a) * ROOMS[t].k) / sum
    const out = [t, at, to]
    at = to
    return out
  })
}

/** tower: central core with lifts, stairs and washrooms, ring corridor, four strips */
function tower(W, D, U) {
  const p = new Plan(W, D, U.name)
  const hw = W / 2 - SKIN
  const hd = D / 2 - SKIN
  const cw = clamp(W * 0.42, 10, 13.5) / 2
  const cd = clamp(D * 0.34, 8, 9.6) / 2
  const c = 1.8
  const L = 1.4
  p.hall(rect(-cw - c, -cd - c, cw + c, -cd))
  p.hall(rect(-cw - c, cd, cw + c, cd + c))
  p.hall(rect(-cw - c, -cd, -cw, cd))
  p.hall(rect(cw, -cd, cw + c, cd))
  // core
  p.room('L1', 'lifts', rect(-L, -cd, L, cd))
  p.room('C1', 'stairs', rect(-cw, -cd, -L, -cd + 3), { door: 'n' })
  p.room('C2', 'shaft', rect(-L - 2.1, -cd + 3, -L, cd), { lift: 'e' })
  p.room('C3', 'riser', rect(-cw, -cd + 3, -L - 2.1, cd), { door: 'w' })
  p.room('C4', 'store', rect(L, -cd, cw, cd - 5.2), { door: 'n' })
  p.room('C5', 'wc', rect(L, cd - 5.2, cw, cd - 2.6), { door: 'e', name: '女卫生间' })
  p.room('C6', 'wc', rect(L, cd - 2.6, cw, cd), { door: 'e', name: '男卫生间' })
  // strips
  share(U.n, -hw, hw).forEach(([t, a, b], i) => p.room(`N${i + 1}`, t, rect(a, -hd, b, -cd - c), { door: 's' }))
  share(U.s, -hw, hw).forEach(([t, a, b], i) => p.room(`S${i + 1}`, t, rect(a, cd + c, b, hd), { door: 'n' }))
  share(U.w, -cd - c, cd + c).forEach(([t, a, b], i) => p.room(`W${i + 1}`, t, rect(-hw, a, -cw - c, b), { door: 'e' }))
  share(U.e, -cd - c, cd + c).forEach(([t, a, b], i) => p.room(`E${i + 1}`, t, rect(cw + c, a, hw, b), { door: 'w' }))
  return p
}

/** slab block: rooms on both sides of a central corridor, core in the middle of the north side */
function bar(W, D, U) {
  const p = new Plan(W, D, U.name)
  const hw = W / 2 - SKIN
  const hd = D / 2 - SKIN
  const c = 0.9
  const core = 5.2
  p.hall(rect(-hw, -c, hw, c))
  p.room('L1', 'lifts', rect(-2.3, -c - 2.2, 2.3, -c))
  p.room('C2', 'shaft', rect(-2.3, -hd, 2.3, -c - 2.2), { lift: 's' })
  p.room('C1', 'stairs', rect(-core, -hd, -2.3, -c), { door: 's' })
  p.room('C5', 'wc', rect(2.3, -hd, core, -c), { door: 's' })
  const bay = U.bay || 7
  const cycle = (list, n) => Array.from({ length: n }, (_, i) => list[i % list.length])
  const side = Math.max(1, Math.round((hw - core) / bay))
  const west = share(cycle(U.n, side), -hw, -core)
  const east = share(cycle([...U.n].reverse(), side), core, hw)
  ;[...west, ...east].forEach(([t, a, b], i) => p.room(`N${i + 1}`, t, rect(a, -hd, b, -c), { door: 's' }))
  const n = Math.max(U.bay ? 1 : U.s.length, Math.round((2 * hw) / bay))
  share(cycle(U.s, n), -hw, hw).forEach(([t, a, b], i) => p.room(`S${i + 1}`, t, rect(a, c, b, hd), { door: 'n' }))
  return p
}

/** one-off plates: room rectangles given as fractions */
function hall(W, D, U) {
  const p = new Plan(W, D, U.name)
  const hw = W / 2 - SKIN
  const hd = D / 2 - SKIN
  let n = 0
  for (const { type, at, closed, ...rest } of U.rooms) {
    const r = rect(-hw + at[0] * 2 * hw, -hd + at[1] * 2 * hd, -hw + at[2] * 2 * hw, -hd + at[3] * 2 * hd)
    if (type === 'corridor') p.hall(r)
    else p.room(`R${++n}`, type, r, { ...rest, ...(closed ? { open: false } : null) })
  }
  return p
}

const LAYOUTS = { tower: [tower, TOWER_USES], bar: [bar, BAR_USES], hall: [hall, HALL_USES] }
/** a room narrower than this means the building is too small for its layout, m */
const LEAST = 0.9

/** draw the plan; a scene pack that asks for the impossible gets told what is wrong */
function draw(layout, use, W, D) {
  const [make, uses] = LAYOUTS[layout] || []
  if (!make) throw new Error(`unknown floor layout "${layout}", use one of: ${Object.keys(LAYOUTS).join(', ')}`)
  if (!Object.hasOwn(uses, use)) throw new Error(`layout "${layout}" has no use "${use}", use one of: ${Object.keys(uses).join(', ')}`)
  const p = make(W, D, uses[use])
  if (!p.rooms.every((r) => r.w >= LEAST && r.d >= LEAST)) throw new Error(`${W} x ${D} m is too small for ${layout}/${use}`)
  return p
}

/**
 * @param {{ layout?: 'tower'|'bar'|'hall', use?: string, W: number, D: number, floor?: number, title?: string }} o
 * @returns {{ W, D, title, rooms: object[], corridor: object|null, key: string }}
 * @throws when layout or use is unknown, or the plate is too small for them
 */
export function planLevel({ layout = 'tower', use = 'office', W, D, floor = 0, title }) {
  const p = draw(layout, use, W, D)
  const same = {}
  for (const r of p.rooms) (same[r.name] ||= []).push(r)
  let no = 0
  for (const r of p.rooms) {
    if (/^[NSWER]/.test(r.key)) r.no = `${floor + 1}${String(++no).padStart(2, '0')}`
    // several rooms of one kind on a floor are told apart by their room number
    if (same[r.name].length > 1 && r.no) r.name = `${r.name} ${r.no}`
    r.label = `${floor + 1}F ${r.name}`
    r.area = Math.round(r.w * r.d)
  }
  const H = p.halls
  const corridor = H.length ? { key: 'corridor', type: 'corridor', name: '走廊', label: `${floor + 1}F 走廊`, kind: 'corridor', open: true, finish: ROOMS.corridor.finish, rects: H, x: H[0].x, z: H[0].z, w: H[0].w, d: H[0].d, area: Math.round(H.reduce((n, r) => n + r.w * r.d, 0)) } : null
  return { W, D, floor, title: title || p.title, layout, use, key: `${layout}:${use}:${W}:${D}`, rooms: p.rooms, corridor }
}

/** room or corridor at a point, null outside the plate */
export function placeAt(plan, x, z) {
  for (const r of plan.rooms) if (has(r, x, z)) return r
  if (plan.corridor?.rects.some((r) => has(r, x, z, EPS))) return plan.corridor
  return null
}

/** people a room is made for */
export const seatsOf = (r) => { const per = ROOMS[r.type].per; return per ? Math.max(1, Math.round(r.area / per)) : 0 }

const NORMAL = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }

/** centre of the door along its wall: nearest to the middle of the room, facing open floor */
export function doorOf(plan, r) {
  if (!r.door || r.open) return null
  const [nx, nz] = NORMAL[r.door]
  const along = nz ? 'x' : 'z'
  const len = nz ? r.w : r.d
  const at = nz ? r.z + (nz * r.d) / 2 : r.x + (nx * r.w) / 2
  const free = (u) => {
    const q = placeAt(plan, nz ? u : at + nx * 0.4, nz ? at + nz * 0.4 : u)
    return !!q && q !== r && q.open
  }
  const reach = len / 2 - DOOR_W / 2 - 0.1
  for (let k = 0; k <= reach; k += 0.1) for (const s of [1, -1]) {
    const u = r[along] + s * k
    if ([-0.5, 0, 0.5].every((o) => free(u + o * DOOR_W))) return { axis: along, at, u, side: r.door }
  }
  return null
}

/**
 * Partition walls: every shared edge once, door gaps cut out, nothing along the facade.
 * @returns {{ axis:'x'|'z', at:number, a:number, b:number, glass:boolean, core:boolean }[]}
 */
export function wallsOf(plan) {
  const hw = plan.W / 2 - SKIN - EPS
  const hd = plan.D / 2 - SKIN - EPS
  const done = []
  const out = []
  const doors = plan.rooms.map((r) => doorOf(plan, r)).filter(Boolean)
  const cutBy = (list, a, b) => list.reduce((parts, [x, y]) => parts.flatMap(([p, q]) => (y <= p || x >= q ? [[p, q]] : [[p, x], [y, q]].filter(([m, n]) => n - m > 0.04))), [[a, b]])
  for (const r of plan.rooms) {
    if (r.open) continue
    for (const side of ['n', 's', 'w', 'e']) {
      const [nx, nz] = NORMAL[side]
      const axis = nz ? 'x' : 'z'
      const at = nz ? r.z + (nz * r.d) / 2 : r.x + (nx * r.w) / 2
      if (Math.abs(at) > (nz ? hd : hw)) continue
      if (r.lift === side) continue
      const [m, l] = nz ? [r.x, r.w] : [r.z, r.d]
      const near = (e) => e.axis === axis && Math.abs(e.at - at) < 0.05
      const taken = done.filter(near).map((e) => [e.a, e.b])
      const holes = doors.filter(near).map((d) => [d.u - DOOR_W / 2, d.u + DOOR_W / 2])
      for (const [a, b] of cutBy(taken, m - l / 2, m + l / 2)) {
        done.push({ axis, at, a, b })
        const u = (a + b) / 2
        const q = placeAt(plan, nz ? u : at + nx * 0.3, nz ? at + nz * 0.3 : u)
        const glass = r.glass && (!q || q.open || q.glass)
        for (const [c, d] of cutBy(holes, a, b)) out.push({ axis, at, a: c, b: d, glass, core: /^C/.test(r.key) })
      }
    }
  }
  return out
}

/** closed walking loop (or there-and-back line) along the corridors: [[x, z], ...] */
export function walkway(plan) {
  const H = plan.corridor?.rects
  if (!H) return null
  if (H.length === 4) {
    const [n, s, w, e] = H
    return [[w.x, n.z], [e.x, n.z], [e.x, s.z], [w.x, s.z], [w.x, n.z]]
  }
  const r = H[0]
  const k = 0.42
  return r.w >= r.d ? [[r.x - r.w * k, r.z], [r.x + r.w * k, r.z], [r.x - r.w * k, r.z]] : [[r.x, r.z - r.d * k], [r.x, r.z + r.d * k], [r.x, r.z - r.d * k]]
}
