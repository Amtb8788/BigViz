// Park pack - planting as spot lists for the instanced `grove` prefab. Every spot is tested
// against buildings, walks, ramps and the lake, so the layout can change without edits here.

import { BLD, LAKE, RAMPS, RAMP, WALK, rampRect } from './layout.js'
import { createRng } from '../../core/rng.js'

const rng = createRng(77)

const boxes = [
  ...Object.values(BLD).map((b) => ({ ...b, pad: 3.2 })),
  ...RAMPS.map((r) => ({ ...rampRect(r, -2, RAMP.roof + 1), pad: 2 }))
]
const inBox = (x, z, k = 1) => boxes.some((b) => Math.abs(x - b.x) < b.w / 2 + b.pad * k && Math.abs(z - b.z) < b.d / 2 + b.pad * k)

function walkDistance(x, z) {
  let best = Infinity
  for (const [a, b] of WALK.edges) {
    const [ax, az] = WALK.nodes[a], [bx, bz] = WALK.nodes[b]
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
const free = (x, z, gap = 2.2) => !inBox(x, z) && walkDistance(x, z) > gap

/** trees on the lawn ring round the lake, clear of the eight openings */
const ring = []
for (let a = 6; a < 360; a += 9) {
  if (Math.abs(((a + 22.5) % 45) - 22.5) < 7) continue
  const t = (a * Math.PI) / 180
  const k = rng.range(0.15, 0.6)
  const rx = LAKE.path.rx + 2 + (LAKE.lawn.rx - LAKE.path.rx - 2) * k, rz = LAKE.path.rz + 1.9 + (LAKE.lawn.rz - LAKE.path.rz - 1.9) * k
  ring.push([rx * Math.cos(t), LAKE.z + rz * Math.sin(t), rng.range(5, 8)])
}

/** double row along the park road, single rows on the verges */
const avenue = []
for (let z = -76; z <= 92; z += 8.5) for (const s of [-1, 1]) {
  if (free(s * 119.2, z)) avenue.push([s * 119.2, z, 8])
  avenue.push([s * 135.8, z + 4, 9])
}
for (let x = -126; x <= 126; x += 9) avenue.push([x, -95.5, 9])
for (const s of [-1, 1]) for (let z = 41; z < 68; z += 7) avenue.push([s * 18.5, z, 7])

for (let x = 24; x < 116; x += 8) for (const s of [-1, 1]) if (Math.abs(x - 78) > 10 && free(s * x, 89)) avenue.push([s * x, 89, 7])
for (const x of [-30, -20, 14, 24, 56, 66]) for (const z of [32, 38]) if (free(x, z, 1.6)) avenue.push([x, z, 7])

const lawns = [[-108, -2, 26, 60], [108, -2, 26, 60], [-80, 76, 26, 16], [77, 76, 22, 16], [-106, 74, 14, 12], [106, 74, 14, 12], [-112, -63, 16, 8]]
const wild = []
for (const [x, z, w, d] of lawns) for (let i = Math.round((w * d) / 70); i > 0; i--) {
  const px = x + rng.jitter(w / 2 - 2), pz = z + rng.jitter(d / 2 - 2)
  if (free(px, pz) && wild.every(([a, b]) => Math.hypot(a - px, b - pz) > 4)) wild.push([px, pz, rng.range(5, 9)])
}

/** clipped hedges round the lawns and flowering shrubs at the lake */
const hedge = []
for (const [x, z, w, d] of lawns) {
  for (let u = -w / 2 + 0.6; u < w / 2; u += 1.15) for (const s of [-1, 1]) if (free(x + u, z + (s * d) / 2, 1.8)) hedge.push([x + u, z + s * (d / 2 - 0.5)])
  for (let v = -d / 2 + 1.6; v < d / 2 - 1; v += 1.15) for (const s of [-1, 1]) if (free(x + (s * w) / 2, z + v, 1.8)) hedge.push([x + s * (w / 2 - 0.5), z + v])
}
const flowers = []
for (let a = 0; a < 360; a += 3) {
  if (Math.abs(((a + 22.5) % 45) - 22.5) < 6 || Math.abs((a % 45) - 22.5) < 4) continue
  const t = (a * Math.PI) / 180
  flowers.push([(LAKE.lawn.rx - 1.1) * Math.cos(t), LAKE.z + (LAKE.lawn.rz - 1.1) * Math.sin(t)])
}

const grove = (id, params) => ({ id: `grove-${id}`, prefab: 'grove', params, info: false })
export const planting = [
  grove('ring', { spots: ring, kind: 'round', y: 0.18, h: 6.5, seed: 2, variants: 4 }),
  grove('avenue', { spots: avenue, kind: 'tall', y: 0.14, h: 8, seed: 5, variants: 4 }),
  grove('wild', { spots: wild, kind: 'round', y: 0.18, h: 7, seed: 8, variants: 3 }),
  grove('hedge', { spots: hedge, kind: 'shrub', y: 0.12, r: 0.75, seed: 3, variants: 3 }),
  grove('flowers', { spots: flowers, kind: 'shrub', y: 0.15, r: 0.55, seed: 6, variants: 3, flowers: 1 })
]
