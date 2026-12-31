// Mesh helpers shared by the converters: weld, simplify, compact.
// `mesh` = flat arrays { position(3), normal(3), uv(2)?, color(4)?, joints(4), weights(4), index }.

import { MeshoptSimplifier } from 'meshoptimizer'

const WIDTH = { position: 3, normal: 3, uv: 2, color: 4, joints: 4, weights: 4 }
const keys = (m) => Object.keys(WIDTH).filter((k) => m[k])

/** merge identical vertices of a triangle soup */
export function weld(m) {
  const n = m.position.length / 3
  const out = Object.fromEntries(keys(m).map((k) => [k, []]))
  const seen = new Map()
  const index = []
  for (let i = 0; i < n; i++) {
    const id = keys(m).map((k) => { let s = ''; for (let a = 0; a < WIDTH[k]; a++) s += Math.round(m[k][i * WIDTH[k] + a] * (k === 'position' ? 2e4 : k === 'normal' ? 40 : 4096)) + ','; return s }).join('|')
    let v = seen.get(id)
    if (v === undefined) {
      v = seen.size
      seen.set(id, v)
      for (const k of keys(m)) for (let a = 0; a < WIDTH[k]; a++) out[k].push(m[k][i * WIDTH[k] + a])
    }
    index.push(v)
  }
  return { ...out, index }
}

/** reduce to about `tris` triangles, then drop unused vertices */
export async function simplify(m, tris, { error = 0.05, sloppy = false } = {}) {
  await MeshoptSimplifier.ready
  const idx = new Uint32Array(m.index)
  const pos = new Float32Array(m.position)
  const target = Math.min(idx.length, Math.round(tris) * 3)
  const n = pos.length / 3
  const attr = new Float32Array(n * 5)
  for (let i = 0; i < n; i++) { attr.set(m.normal.slice(i * 3, i * 3 + 3), i * 5); if (m.uv) attr.set(m.uv.slice(i * 2, i * 2 + 2), i * 5 + 3) }
  const [r] = sloppy
    ? MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, target, error)
    : MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.3, 0.3, 0.3, 1, 1], null, target, error, ['Permissive'])
  return compact(m, r)
}

export function compact(m, index) {
  const map = new Map()
  const out = Object.fromEntries(keys(m).map((k) => [k, []]))
  const idx = []
  for (const v of index) {
    let t = map.get(v)
    if (t === undefined) {
      t = map.size
      map.set(v, t)
      for (const k of keys(m)) for (let a = 0; a < WIDTH[k]; a++) out[k].push(m[k][v * WIDTH[k] + a])
    }
    idx.push(t)
  }
  return { ...out, index: idx }
}

export function concat(list) {
  const out = Object.fromEntries(keys(list[0]).map((k) => [k, []]))
  out.index = []
  let base = 0
  for (const m of list) {
    for (const k of keys(m)) for (const v of m[k]) out[k].push(v)
    for (const v of m.index) out.index.push(v + base)
    base += m.position.length / 3
  }
  return out
}

/** four strongest influences, merged per joint, as bytes that sum to 255 */
export function packWeights(pairs) {
  const sum = new Map()
  for (const [j, w] of pairs) if (w > 0) sum.set(j, (sum.get(j) || 0) + w)
  const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const total = top.reduce((a, [, w]) => a + w, 0) || 1
  const joints = [0, 0, 0, 0], weights = [0, 0, 0, 0]
  top.forEach(([j, w], i) => { joints[i] = j; weights[i] = Math.round((w / total) * 255) })
  weights[0] += 255 - weights.reduce((a, w) => a + w, 0)
  return { joints, weights }
}
