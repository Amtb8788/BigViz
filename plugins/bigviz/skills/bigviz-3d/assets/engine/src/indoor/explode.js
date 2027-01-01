// Lifting the floors of a building apart. Pure numbers.

/** gap added under every floor so that the whole stack grows by a readable, limited amount */
export const gapFor = (floors) => (floors < 2 ? 4 : Math.max(1.6, Math.min(4.2, 60 / (floors - 1))))

/** lift of floor i (the roof counts as floor `floors`) at progress k (0 closed .. 1 apart) */
export const liftOf = (i, floors, k) => i * gapFor(floors) * k

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Nearest floor hit by a ray in building-local space.
 * @param {{ o: number[], d: number[] }} ray @param {{ y: number, h: number }[]} levels
 * @returns {number} floor index, -1 = none
 */
export function floorOnRay(ray, levels, W, D, k = 1) {
  let best = -1
  let near = Infinity
  levels.forEach((l, i) => {
    const y = l.y + liftOf(i, levels.length, k)
    // the gap above belongs to the floor, so a click between two slabs still finds one
    const gap = i < levels.length - 1 ? liftOf(i + 1, levels.length, k) - liftOf(i, levels.length, k) : 0
    const t = boxHit(ray, [-W / 2, y - 0.3, -D / 2], [W / 2, y + l.h - 0.3 + gap, D / 2])
    if (t != null && t < near) { near = t; best = i }
  })
  return best
}

/** distance along a ray to a box, null when it misses */
export function boxHit({ o, d }, min, max) {
  let t0 = 0
  let t1 = Infinity
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) return null; continue }
    let a = (min[i] - o[i]) / d[i]
    let b = (max[i] - o[i]) / d[i]
    if (a > b) [a, b] = [b, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, b)
    if (t0 > t1) return null
  }
  return t0
}
