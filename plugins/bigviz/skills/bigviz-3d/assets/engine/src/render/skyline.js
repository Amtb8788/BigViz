// City buildings around a realistic board: glass towers on podiums, residential slabs and
// ribbon-window offices, textured with the true-scale tiles of facades.js. Each tile is one
// merged mesh, so the whole skyline is under a dozen draw calls.

import * as THREE from 'three'
import { mat, registerNightLit, surfaceMat } from './materials.js'
import { curtainTile, ribbonTile, punchedTile } from './facades.js'

const WALLS = ['#d3c8b4', '#c4bfb6', '#cdb9a0', '#dcd8cf']

export class Skyline {
  /** @param {new () => object} Batch quad batcher of surroundings.js, @param {object} rng */
  constructor(Batch, rng) {
    this.Batch = Batch
    this.rng = rng
    this.sheets = new Map()
    this.roof = new Batch()
    this.trim = new Batch()
    this.plant = new Batch()
  }

  sheet(tile) {
    registerNightLit(tile.material, 1.1, 'street')
    if (!this.sheets.has(tile)) this.sheets.set(tile, new this.Batch())
    return this.sheets.get(tile)
  }

  /** four facade walls; floors start at y0, bays start at a corner */
  shaft(tile, [x0, z0, x1, z1], y0, y1, phase = 0) {
    this.sheet(tile).box(x0, z0, x1, z1, y0, y1, (len, h) => {
      const u = phase * tile.bay / tile.tw, v = phase * tile.fh / tile.th
      return [[u, v], [u + len / tile.tw, v], [u + len / tile.tw, v + h / tile.th], [u, v + h / tile.th]]
    })
  }

  solid(batch, [x0, z0, x1, z1], y0, y1) {
    batch.box(x0, z0, x1, z1, y0, y1, (len, h) => [[0, 0], [len / 4, 0], [len / 4, h / 4], [0, h / 4]])
    batch.rect(x0, z0, x1, z1, y1)
  }

  /** roof deck behind a parapet, with stair head, cooling plant and ducts */
  top(r, y) {
    const { rng } = this
    const [x0, z0, x1, z1] = r
    this.roof.rect(x0, z0, x1, z1, y - 0.9)
    const t = 0.3
    for (const w of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0 + t, x0 + t, z1 - t], [x1 - t, z0 + t, x1, z1 - t]]) this.solid(this.trim, w, y - 0.9, y + 0.15)
    const w = x1 - x0, d = z1 - z0
    const at = (u, v, ww, dd, h, batch) => { const cx = x0 + w * u, cz = z0 + d * v; this.solid(batch, [cx - ww / 2, cz - dd / 2, cx + ww / 2, cz + dd / 2], y - 0.9, y + h) }
    at(rng.range(0.35, 0.65), rng.range(0.4, 0.6), Math.min(8, w * 0.4), Math.min(7, d * 0.45), 3.2, this.trim)
    for (let i = rng.int(2, 5); i > 0; i--) at(rng.range(0.14, 0.86), rng.range(0.16, 0.84), rng.range(1.6, 3.4), rng.range(1.4, 2.6), rng.range(0.6, 1.4), this.plant)
  }

  tower([x0, z0, x1, z1], y, floors) {
    const { rng } = this
    const tile = curtainTile(rng.pick(['blue', 'green', 'silver']), rng.int(0, 1))
    const podium = ribbonTile(2)
    const p = tile.fh * rng.int(2, 3) + 1
    this.shaft(podium, [x0, z0, x1, z1], y, y + p, 0)
    this.top([x0, z0, x1, z1], y + p)
    // shaft snapped to whole curtain-wall bays, set back from the podium edge
    const snap = (v) => Math.max(12, Math.floor(v / tile.bay) * tile.bay)
    const w = snap(Math.min(34, (x1 - x0) * rng.range(0.62, 0.8))), d = snap(Math.min(32, (z1 - z0) * rng.range(0.62, 0.8)))
    const cx = (x0 + x1) / 2 + rng.jitter(1.5), cz = (z0 + z1) / 2 + rng.jitter(1.5)
    const h = floors * tile.fh
    const step = floors > 18 && rng.chance(0.5) ? tile.fh * rng.int(3, 6) : 0
    const r = [cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2]
    this.shaft(tile, r, y + p - 0.9, y + p + h - step, rng.int(0, 9))
    this.top(r, y + p + h - step)
    if (step) {
      const q = tile.bay * 2
      const s = [r[0] + q, r[1] + q, r[2] - q, r[3] - q]
      this.shaft(tile, s, y + p + h - step - 0.9, y + p + h, 3)
      this.top(s, y + p + h)
    }
  }

  /** @param {boolean} near model the balconies (far slabs have them in the texture only) */
  slab([x0, z0, x1, z1], y, floors, near) {
    const { rng } = this
    const wall = rng.pick(WALLS)
    const tile = punchedTile(true, 3, wall)
    const alongX = x1 - x0 >= z1 - z0
    const deep = 13
    const span = Math.floor((alongX ? x1 - x0 : z1 - z0) / tile.bay) * tile.bay
    const c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, m = alongX ? (x0 + x1) / 2 : (z0 + z1) / 2
    const r = alongX ? [m - span / 2, c - deep / 2, m + span / 2, c + deep / 2] : [c - deep / 2, m - span / 2, c + deep / 2, m + span / 2]
    const h = floors * tile.fh
    this.shaft(tile, r, y, y + h, 0)
    this.top(r, y + h + 0.9)
    if (!near) return
    // balcony stacks on the long sides
    for (let b = 0; b < span / tile.bay; b += 2) {
      const a = (alongX ? r[0] : r[1]) + b * tile.bay + 0.35, e = a + tile.bay - 0.7
      for (let f = 1; f < floors; f++) {
        const fy = y + f * tile.fh
        for (const s of [1, -1]) {
          const edge = s > 0 ? (alongX ? r[3] : r[2]) : (alongX ? r[1] : r[0])
          const o0 = Math.min(edge, edge + s * 1.3), o1 = Math.max(edge, edge + s * 1.3)
          this.solid(this.trim, alongX ? [a, o0, e, o1] : [o0, a, o1, e], fy - 0.12, fy + 1.0)
        }
      }
    }
  }

  office(r, y, floors) {
    const tile = ribbonTile(this.rng.int(2, 3))
    this.shaft(tile, r, y, y + floors * tile.fh + 0.6, 0)
    this.top(r, y + floors * tile.fh + 0.6)
  }

  meshes() {
    const out = [...this.sheets].map(([tile, b]) => [`city.${tile.material.name}`, b.mesh(tile.material)])
    out.push(['city.roofs', this.roof.mesh(surfaceMat('concrete', 1, '#b9b7b0'))], ['city.trim', this.trim.mesh(mat('facade'))], ['city.plant', this.plant.mesh(mat('paint.grey'))])
    return out.map(([name, m]) => { m.name = name; m.castShadow = true; return m })
  }
}

/** sun-facing colour check used by tests: every tile must declare its real size */
export const tileSizes = () => [curtainTile('blue', 0), ribbonTile(2), punchedTile(true, 3, WALLS[0])].map(({ tw, th, bay, fh }) => ({ tw, th, bay, fh }))
