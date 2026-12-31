// Geometry batcher of one floor: every piece of furniture is written straight into one vertex
// list per material, so a furnished floor of some hundred objects costs about a dozen draw
// calls. A cursor (place) turns room coordinates into plate coordinates.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { indoorMat, cellUv, floorMetres } from './mats.js'

const _c = new THREE.Color()
const shapes = new Map()
const shape = (key, make) => { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key) }
const colours = new Map()
const colour = (hex) => { if (!colours.has(hex)) { _c.set(hex); colours.set(hex, [_c.r, _c.g, _c.b]) } return colours.get(hex) }

// unit box faces: normal, corners
const FACES = [
  [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
  [[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]
]

export class Batch {
  /** @param {{ low?: boolean }} o low: fewer triangles, for floors seen in a stack from afar */
  constructor({ low = false } = {}) {
    this.low = low
    this.lists = new Map()
    this.stack = []
    /** places for people: { x, y, z, yaw, anim, chance, room } */
    this.seats = []
    this.room = null
    this.m = [1, 0, 0, 0, 0] // cos, sin, x, y, z
  }

  /** run `fn` with the cursor moved to (x, z), raised by y and turned by ry */
  place(x, z, ry, fn, y = 0) {
    const [c, s, ox, oy, oz] = this.m
    this.stack.push(this.m)
    const k = Math.cos(ry), n = Math.sin(ry)
    this.m = [c * k - s * n, s * k + c * n, ox + c * x + s * z, oy + y, oz - s * x + c * z]
    fn(this)
    this.m = this.stack.pop()
  }

  /** a point of the cursor frame in plate coordinates, with the heading of `yaw` */
  world(x, z, yaw = 0, y = 0) {
    const [c, s, ox, oy, oz] = this.m
    return { x: ox + c * x + s * z, y: oy + y, z: oz - s * x + c * z, yaw: Math.atan2(s, c) + yaw }
  }

  /** somebody may sit / stand here, looking along yaw; chance = how often the place is taken */
  seat(x, z, yaw, anim, chance = 0.7) {
    this.seats.push({ ...this.world(x, z, yaw), anim, chance, room: this.room })
  }

  _list(mat) {
    let l = this.lists.get(mat)
    if (!l) this.lists.set(mat, (l = { p: [], n: [], u: [], c: [], i: [], count: 0 }))
    return l
  }

  _vertex(l, x, y, z, nx, ny, nz, u, v, col) {
    const [c, s, ox, oy, oz] = this.m
    l.p.push(ox + c * x + s * z, oy + y, oz - s * x + c * z)
    l.n.push(c * nx + s * nz, ny, -s * nx + c * nz)
    l.u.push(u, v)
    l.c.push(col[0], col[1], col[2])
    return l.count++
  }

  /** box standing on y; uv in metres / `tile` */
  box(mat, hex, x, y, z, w, h, d, { tile = 1, skip = '' } = {}) {
    const l = this._list(mat)
    const col = colour(hex)
    const hw = w / 2, hh = h / 2, hd = d / 2
    for (const [n, ...v] of FACES) {
      if (n[1] === -1 && y < 0.02) continue
      if (skip === 'top' && n[1] === 1) continue
      const o = v.map(([a, b, c]) => {
        const X = a * hw, Y = b * hh, Z = c * hd
        const u = n[0] ? Z : X
        const t = n[1] ? Z : Y + hh
        return this._vertex(l, x + X, y + hh + Y, z + Z, n[0], n[1], n[2], u / tile, t / tile, col)
      })
      l.i.push(o[0], o[1], o[2], o[0], o[2], o[3])
    }
    return this
  }

  /** upholstery: a box with rounded edges (a plain box when `low`) */
  soft(mat, hex, x, y, z, w, h, d, r = 0.05) {
    if (this.low) return this.box(mat, hex, x, y, z, w, h, d)
    const k = Math.min(r, w / 2.05, h / 2.05, d / 2.05)
    return this.mesh(mat, hex, shape(`r${[w, h, d, k].map((v) => v.toFixed(3))}`, () => new RoundedBoxGeometry(w, h, d, 2, k)), x, y + h / 2, z)
  }

  /** cylinder standing on y */
  cyl(mat, hex, x, y, z, r, h, { seg = 14, r2 = r, lie = false } = {}) {
    const n = this.low ? Math.min(seg, 7) : seg
    const g = shape(`c${[r, h, r2].map((v) => v.toFixed(3))}:${n}${lie}`, () => { const q = new THREE.CylinderGeometry(r2, r, h, n); return lie ? q.rotateZ(Math.PI / 2) : q })
    return this.mesh(mat, hex, g, x, lie ? y + r : y + h / 2, z)
  }

  ball(mat, hex, x, y, z, r, sy = 1) {
    return this.mesh(mat, hex, shape(`b${r.toFixed(3)}:${sy}:${this.low}`, () => new THREE.SphereGeometry(r, this.low ? 6 : 12, this.low ? 4 : 8).scale(1, sy, 1)), x, y, z)
  }

  mesh(mat, hex, geo, x, y, z) {
    const l = this._list(mat)
    const col = colour(hex)
    const { position: p, normal: n, uv } = geo.attributes
    const base = l.count
    for (let i = 0; i < p.count; i++) this._vertex(l, x + p.getX(i), y + p.getY(i), z + p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col)
    if (geo.index) for (let i = 0; i < geo.index.count; i++) l.i.push(base + geo.index.getX(i))
    else for (let i = 0; i < p.count; i++) l.i.push(base + i)
    return this
  }

  /** free quad from four corners (counter-clockwise from the front) */
  quad(mat, hex, v, n, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const l = this._list(mat)
    const col = colour(hex)
    const o = v.map((q, i) => this._vertex(l, q[0], q[1], q[2], n[0], n[1], n[2], uv[i][0], uv[i][1], col))
    l.i.push(o[0], o[1], o[2], o[0], o[2], o[3])
    return this
  }

  /** upright picture of an atlas cell facing +z, bottom edge at y */
  picture(mat, cell, x, y, z, w, h) {
    const [a, b, c, d] = cellUv(cell)
    return this.quad(mat, '#ffffff', [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], [0, 0, 1], [[a, b], [c, b], [c, d], [a, d]])
  }

  /** floor finish over a rectangle, laid out in plate metres so neighbouring pieces line up */
  floor(finish, { x, z, w, d }, y = 0.02) {
    const t = floorMetres(finish)
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2
    return this.quad(`floor:${finish}`, '#ffffff', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0], [[x0 / t, -z1 / t], [x1 / t, -z1 / t], [x1 / t, -z0 / t], [x0 / t, -z0 / t]])
  }

  /** @returns {{ key: string, geometry: THREE.BufferGeometry, material: THREE.Material }[]} */
  build() {
    const out = []
    for (const [key, l] of this.lists) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(l.u, 2))
      g.setAttribute('color', new THREE.Float32BufferAttribute(l.c, 3))
      g.setIndex(l.i)
      g.computeBoundingSphere()
      g.computeBoundingBox()
      out.push({ key, geometry: g, material: indoorMat(key) })
    }
    this.lists.clear()
    return out
  }
}

/** glass and light sources throw no shadow */
export const castsShadow = (key) => !['glass', 'clearPane', 'lamp', 'screen'].includes(key) && !key.startsWith('floor:')
