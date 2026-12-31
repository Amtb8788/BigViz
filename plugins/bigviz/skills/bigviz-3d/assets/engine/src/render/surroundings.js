// Realistic style surroundings: replaces the desk. Real-scale ground to the horizon around the
// board: sidewalk ring (with openings where site roads leave the board), a 4-lane ring road
// with worn markings, a city grid of blocks with curbs and facade-textured buildings, then
// fields out to the fog. Everything is a handful of merged meshes (few draw calls).

import * as THREE from 'three'
import { surfaceMat, mat } from './materials.js'
import { Skyline } from './skyline.js'
import { libraryOn } from './library.js'
import { createRng } from '../core/rng.js'

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()

/** Minimal quad batcher: flat arrays -> one BufferGeometry */
class Batch {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.idx = [] }
  /** v: 4 [x,y,z] corners in order around the quad, nrm wanted normal, uv 4 [u,v], col rgb */
  quad(v, nrm, uv, col = [1, 1, 1]) {
    _a.set(v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2])
    _b.set(v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2])
    const flip = _a.cross(_b).dot(_b.set(...nrm)) < 0
    const o = this.p.length / 3
    for (let k = 0; k < 4; k++) {
      this.p.push(...v[k]); this.n.push(...nrm); this.uv.push(...uv[k]); this.c.push(...col)
    }
    if (flip) this.idx.push(o, o + 2, o + 1, o, o + 3, o + 2)
    else this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  /** horizontal rect at height y, planar uv metres / tile */
  rect(x0, z0, x1, z1, y, tile = 8, col) {
    if (x1 - x0 <= 0 || z1 - z0 <= 0) return
    const v = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]
    this.quad(v, [0, 1, 0], v.map((p) => [p[0] / tile, p[2] / tile]), col)
  }
  /** raised slab: top + 4 curb faces from y0 to y1 */
  slab(x0, z0, x1, z1, y0, y1, tile = 8, col) {
    this.rect(x0, z0, x1, z1, y1, tile, col)
    this.box(x0, z0, x1, z1, y0, y1, (len, h) => [[0, 0], [len / tile, 0], [len / tile, h / tile], [0, h / tile]], col, false)
  }
  /** 4 vertical walls; uvf(len, h) -> 4 uv corners */
  box(x0, z0, x1, z1, y0, y1, uvf, col) {
    const h = y1 - y0
    const walls = [
      [[x0, z1], [x1, z1], [0, 0, 1]], [[x1, z1], [x1, z0], [1, 0, 0]],
      [[x1, z0], [x0, z0], [0, 0, -1]], [[x0, z0], [x0, z1], [-1, 0, 0]]
    ]
    for (const [[ax, az], [bx, bz], nrm] of walls) {
      const len = Math.hypot(bx - ax, bz - az)
      this.quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], nrm, uvf(len, h), col)
    }
  }
  mesh(material, { colors = false } = {}) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    const m = new THREE.Mesh(g, material)
    m.receiveShadow = true
    return m
  }
}

/** split [a,b] by openings [{c,w}] -> kept intervals */
function cut(a, b, holes) {
  const out = []
  let s = a
  for (const h of [...holes].sort((p, q) => p.c - q.c)) {
    const h0 = h.c - h.w / 2
    const h1 = h.c + h.w / 2
    if (h1 <= s || h0 >= b) continue
    if (h0 > s) out.push([s, h0])
    s = Math.max(s, h1)
  }
  if (s < b) out.push([s, b])
  return out
}
/** gaps between sorted intervals */
const gaps = (iv) => iv.slice(1).map((b, i) => [iv[i][1], b[0]])

/**
 * @param {{ board:{w:number,d:number}, roads?:object, seed?:number, extent?:number }} cfg
 * @returns {THREE.Group}
 */
export function buildSurroundings({ board, roads, seed = 7, extent = 700 }) {
  const g = new THREE.Group()
  g.name = 'surroundings'
  const rng = createRng(seed * 31 + 5)
  const hx = board.w / 2
  const hz = board.d / 2
  const SW = 3.5
  const RW = 15
  const B = 56
  const ST = 14
  const L = extent
  // openings in the sidewalk ring where board roads leave the board
  const open = { n: [], s: [], e: [], w: [] }
  for (const [x, z] of Object.values(roads?.nodes || {})) {
    if (Math.abs(x) > hx - 8 && Math.abs(z) < hz - 8) open[x > 0 ? 'e' : 'w'].push({ c: z, w: 9 })
    else if (Math.abs(z) > hz - 8 && Math.abs(x) < hx - 8) open[z > 0 ? 's' : 'n'].push({ c: x, w: 9 })
  }
  const asphalt = new Batch()
  const walk = new Batch()
  const grass = new Batch()
  const marks = new Batch()
  const yellow = new Batch()
  const city = new Skyline(Batch, rng)
  const trees = []
  // asphalt everywhere around the board (slightly below the board top)
  const ay = -0.01
  asphalt.rect(-L, -L, L, -hz, ay); asphalt.rect(-L, hz, L, L, ay)
  asphalt.rect(-L, -hz, -hx, hz, ay); asphalt.rect(hx, -hz, L, hz, ay)
  // sidewalk ring A hugging the board
  const sy = 0.15
  for (const [a, b] of cut(-hx - SW, hx + SW, open.n)) walk.slab(a, -hz - SW, b, -hz, ay, sy)
  for (const [a, b] of cut(-hx - SW, hx + SW, open.s)) walk.slab(a, hz, b, hz + SW, ay, sy)
  for (const [a, b] of cut(-hz, hz, open.w)) walk.slab(-hx - SW, a, -hx, b, ay, sy)
  for (const [a, b] of cut(-hz, hz, open.e)) walk.slab(hx, a, hx + SW, b, ay, sy)
  // city grid: central intervals split by a street on the axis, then blocks outward
  const axis = (h) => {
    const inner = h + SW
    const iv = [[-inner, -ST / 2], [ST / 2, inner]]
    for (let s = inner + RW; s + 20 < L; s += B + ST) { iv.push([s, Math.min(L, s + B)]); iv.unshift([-Math.min(L, s + B), -s]) }
    return iv
  }
  const xs = axis(hx)
  const zs = axis(hz)
  const X0 = hx + SW + RW
  const Z0 = hz + SW + RW
  for (const [x0, x1] of xs) {
    for (const [z0, z1] of zs) {
      if (x1 <= X0 && x0 >= -X0 && z1 <= Z0 && z0 >= -Z0) continue
      block(x0, z0, x1, z1)
    }
  }
  // markings: ring road (double yellow centre, dashed lanes, solid edges) + grid street centres
  const my = ay + 0.012
  const along = (batch, ax, c, a, b, w, dash = 0, gap = 0) => {
    const step = dash ? dash + gap : b - a
    for (let s = a; s < b; s += step) {
      const e = Math.min(b, s + (dash || b - a))
      if (ax === 'z') batch.rect(c - w / 2, s, c + w / 2, e, my, 1)
      else batch.rect(s, c - w / 2, e, c + w / 2, my, 1)
    }
  }
  const ringSide = (ax, sign, span, holes) => {
    const c = sign * (ax === 'z' ? hx : hz) + sign * (SW + RW / 2)
    for (const [a, b] of cut(-span, span, holes)) {
      for (const o of [-0.13, 0.13]) along(yellow, ax, c + o, a, b, 0.12)
      for (const o of [-RW / 4, RW / 4]) along(marks, ax, c + o, a, b, 0.14, 3, 6)
      for (const o of [-(RW / 2 - 0.5), RW / 2 - 0.5]) along(marks, ax, c + o, a, b, 0.14)
    }
  }
  const ringHoles = (list) => [{ c: 0, w: ST + 6 }, ...list.map((h) => ({ c: h.c, w: h.w + 4 }))]
  ringSide('z', 1, hz - 2, ringHoles(open.e))
  ringSide('z', -1, hz - 2, ringHoles(open.w))
  ringSide('x', 1, hx - 2, ringHoles(open.s))
  ringSide('x', -1, hx - 2, ringHoles(open.n))
  const NEAR = 360
  for (const [a, b] of gaps(xs)) {
    const c = (a + b) / 2
    if (Math.abs(c) > NEAR) continue
    for (const [z0, z1] of zs) if (!(Math.abs(c) < X0 && Math.abs((z0 + z1) / 2) < Z0) && Math.abs(z0) < NEAR) along(marks, 'z', c, z0 + 2, z1 - 2, 0.14, 3, 6)
  }
  for (const [a, b] of gaps(zs)) {
    const c = (a + b) / 2
    if (Math.abs(c) > NEAR) continue
    for (const [x0, x1] of xs) if (!(Math.abs(c) < Z0 && Math.abs((x0 + x1) / 2) < X0) && Math.abs(x0) < NEAR) along(marks, 'x', c, x0 + 2, x1 - 2, 0.14, 3, 6)
  }
  // fields beyond the city, out into the fog
  const F = 6000
  grass.rect(-F, -F, F, -L, ay); grass.rect(-F, L, F, F, ay)
  grass.rect(-F, -L, -L, L, ay); grass.rect(L, -L, F, L, ay)

  const add = (m, cast = false) => { m.castShadow = cast; g.add(m); return m }
  add(asphalt.mesh(surfaceMat('asphalt', 1))).name = 'city.asphalt'
  add(walk.mesh(surfaceMat(libraryOn() ? 'pavement' : 'paving', 1)), true).name = 'city.sidewalk'
  add(grass.mesh(surfaceMat('grass', 1))).name = 'city.grass'
  const decal = (role) => {
    const m = mat(role).clone()
    m.polygonOffset = true
    m.polygonOffsetFactor = -2
    m.polygonOffsetUnits = -2
    return m
  }
  add(marks.mesh(decal('marking'))).name = 'city.marks'
  add(yellow.mesh(decal('marking.yellow'))).name = 'city.marks.yellow'
  for (const m of city.meshes()) g.add(m)
  // the builder plants these (instanced): trees belong to the prefab layer
  g.userData.trees = trees
  return g

  function block(x0, z0, x1, z1) {
    const d = Math.max(Math.abs((x0 + x1) / 2), Math.abs((z0 + z1) / 2))
    walk.slab(x0, z0, x1, z1, ay, sy)
    // street trees on the kerb, only where a camera gets close
    if (d < 230) {
      const n = Math.floor((x1 - x0) / 11), k = Math.floor((z1 - z0) / 11)
      for (let i = 0; i < n; i++) for (const z of [z0 + 1.4, z1 - 1.4]) trees.push([x0 + (i + 0.5) * ((x1 - x0) / n), z])
      for (let j = 1; j < k - 1; j++) for (const x of [x0 + 1.4, x1 - 1.4]) trees.push([x, z0 + (j + 0.5) * ((z1 - z0) / k)])
    }
    const m = 5
    const lot = [x0 + m, z0 + m, x1 - m, z1 - m]
    const w = lot[2] - lot[0], l = lot[3] - lot[1]
    if (w < 12 || l < 12) return
    const use = rng.next()
    if (use < 0.1) {
      grass.rect(...lot, sy + 0.02)
      if (d < 260) for (let i = 0; i < 12; i++) trees.push([rng.range(lot[0] + 3, lot[2] - 3), rng.range(lot[1] + 3, lot[3] - 3)])
    } else if (use < 0.42) {
      // residential: parallel slabs with a garden between them
      const floors = rng.int(d < 160 ? 8 : 14, d < 160 ? 18 : 32)
      grass.rect(...lot, sy + 0.02)
      const rows = Math.max(1, Math.floor((l + 14) / 30))
      for (let i = 0; i < rows; i++) { const c = lot[1] + (i + 0.5) * (l / rows); city.slab([lot[0] + 1, c - 7, lot[2] - 1, c + 7], sy, floors, d < 160) }
    } else if (use < 0.72 || w > 90 || l > 90) {
      const nx = Math.max(1, Math.round(w / 46)), nz = Math.max(1, Math.round(l / 46))
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const cw = w / nx, cl = l / nz
        city.tower([lot[0] + i * cw + 2, lot[1] + j * cl + 2, lot[0] + (i + 1) * cw - 2, lot[1] + (j + 1) * cl - 2], sy, d < 160 ? rng.int(8, 16) : rng.int(12, 34))
      }
    } else {
      const split = w > 40 ? 2 : 1
      for (let i = 0; i < split; i++) city.office([lot[0] + i * (w / split) + 1, lot[1] + rng.range(1, 6), lot[0] + (i + 1) * (w / split) - 2, lot[3] - rng.range(1, 6)], sy, rng.int(4, 9))
    }
  }
}
