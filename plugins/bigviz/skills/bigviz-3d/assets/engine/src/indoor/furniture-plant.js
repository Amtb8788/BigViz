// Equipment of utility rooms and stores: compressors, chillers, pumps, tanks, pallet racks.

/** screw compressor in its acoustic cabinet, panel towards +z */
export function compressor(b) {
  b.box('paint', '#2f5d8c', 0, 0.12, 0, 2.2, 1.55, 1.2)
  b.box('paint', '#24282c', 0, 0, 0, 2.2, 0.12, 1.2)
  b.box('paint', '#dfe3e4', -0.45, 0.25, 0.605, 1.1, 1.3, 0.012)
  b.place(0.62, 0.61, 0, () => b.picture('screen', 'dash', 0, 0, 0, 0.36, 0.24), 1.15)
  for (let i = 0; i < 7; i++) b.box('paint', '#1f3f60', 0.62, 0.3 + i * 0.09, 0.605, 0.7, 0.03, 0.014)
  b.cyl('metal', '#aab1b5', -0.7, 1.67, -0.2, 0.11, 0.9)
}

export function tank(b, r = 0.55, h = 2.2, hex = '#dfe3e4') {
  b.cyl('paint', hex, 0, 0.35, 0, r, h, { seg: 24 })
  b.ball('paint', hex, 0, 0.35 + h, 0, r, 0.35)
  for (let i = 0; i < 3; i++) b.place(0, 0, i * 2.094, () => b.box('metal', '#5f666b', 0, 0, r * 0.8, 0.09, 0.45, 0.09))
  b.cyl('metal', '#aab1b5', 0, 0.35 + h + r * 0.34, 0, 0.05, 0.4)
}

/** water chiller: two shells one above the other with compressor and panel */
export function chiller(b) {
  b.box('paint', '#4a5054', 0, 0, 0, 3.6, 0.18, 1.3)
  b.cyl('paint', '#c9d3d8', 0, 0.24, -0.25, 0.42, 3.4, { lie: true, seg: 24 })
  b.cyl('paint', '#2f6f9f', 0, 0.85, 0.2, 0.36, 3.2, { lie: true, seg: 24 })
  b.cyl('paint', '#3a4046', -0.7, 1.55, 0, 0.32, 1.0, { lie: true, seg: 18 })
  b.box('paint', '#eceff0', 1.1, 0.95, 0.72, 0.7, 0.9, 0.22)
  b.place(1.1, 0.835, 0, () => b.picture('screen', 'dash', 0, 0, 0, 0.42, 0.3), 1.35)
  for (const s of [-1, 1]) b.cyl('metal', '#8d959a', s * 1.82, 0.4, 0, 0.44, 0.1, { lie: true, seg: 20 })
}

export function pump(b) {
  b.box('paint', '#4a5054', 0, 0, 0, 1.1, 0.12, 0.5)
  b.cyl('paint', '#2f6f9f', 0.22, 0.16, 0, 0.17, 0.6, { lie: true })
  b.cyl('paint', '#2f6f9f', -0.32, 0.12, 0, 0.22, 0.26, { lie: true, seg: 18 })
  b.cyl('metal', '#8d959a', -0.32, 0.5, 0, 0.09, 0.9)
}

/** straight pipe along x at height y */
export function pipe(b, len, y, { r = 0.13, hex = '#3f8f5f' } = {}) {
  b.cyl('paint', hex, 0, y, 0, r, len, { lie: true })
  for (let x = -len / 2 + 0.6; x < len / 2; x += 2.4) { b.box('metal', '#6a7075', x, 0, 0, 0.06, y, 0.06); b.cyl('metal', '#aab1b5', x + 0.9, y - 0.03, 0, r + 0.03, 0.05, { lie: true }) }
}

const LOADS = ['#b98b5c', '#a87c50', '#c59a6b', '#4d7fa8', '#d3d8da']

/** pallet rack along x: `bays` of 2.7 m, `levels` beams high */
export function palletRack(b, rng, bays, levels = 4, lh = 1.45) {
  const W = bays * 2.7
  for (let i = 0; i <= bays; i++) for (const z of [-0.5, 0.5]) b.box('paint', '#2f5d8c', -W / 2 + i * 2.7, 0, z, 0.1, levels * lh + 0.4, 0.08)
  for (let l = 0; l < levels; l++) {
    const y = l * lh
    if (l) for (const z of [-0.5, 0.5]) b.box('paint', '#e07b28', 0, y - 0.12, z, W, 0.12, 0.05)
    for (let i = 0; i < bays; i++) for (const s of [-0.63, 0.63]) {
      if (!rng.chance(0.82)) continue
      const x = -W / 2 + (i + 0.5) * 2.7 + s
      b.box('wood', '#c59a6b', x, y, 0, 1.15, 0.13, 1)
      const h = rng.range(0.6, 1.08)
      const hex = rng.pick(LOADS)
      if (b.low) { b.box('paint', hex, x, y + 0.13, 0, 1.05, h, 0.94); continue }
      for (const u of [-0.27, 0.27]) for (const v of [-0.24, 0.24]) b.box('paint', hex, x + u, y + 0.13, v, 0.51, h, 0.45)
      b.box('paint', '#f1f1ee', x + 0.2, y + 0.13 + h * 0.4, 0.468, 0.18, 0.12, 0.004)
    }
  }
}

/** pallet of goods on the floor */
export function pallet(b, rng) {
  b.box('wood', '#c59a6b', 0, 0, 0, 1.2, 0.14, 1)
  const h = rng.range(0.5, 1.2)
  const hex = rng.pick(LOADS)
  for (const u of [-0.28, 0.28]) for (const v of [-0.24, 0.24]) b.box('paint', hex, u, 0.14, v, 0.54, h, 0.46)
}

/** hand pallet truck */
export function palletTruck(b) {
  for (const s of [-1, 1]) b.box('paint', '#e0922a', s * 0.2, 0.08, 0.3, 0.16, 0.06, 1.15)
  b.box('paint', '#e0922a', 0, 0.08, -0.36, 0.5, 0.34, 0.2)
  b.box('metal', '#3a4046', 0, 0.4, -0.45, 0.05, 0.8, 0.05)
  b.box('paint', '#22262a', 0, 1.18, -0.45, 0.4, 0.05, 0.05)
}

/** warehouse steel shelf along x */
export function shelf(b, rng, len, h = 2) {
  for (const y of [0.12, h * 0.36, h * 0.66, h * 0.95]) {
    b.box('metal', '#aab1b5', 0, y, 0, len, 0.03, 0.5)
    for (let x = -len / 2 + 0.25; x < len / 2 - 0.2; x += 0.46) if (rng.chance(0.75) && y < h * 0.9) b.box('paint', rng.pick(['#c59a6b', '#4d7fa8', '#d3d8da', '#8a9a83', '#b98b5c']), x, y + 0.03, 0, 0.38, rng.range(0.16, h * 0.24), 0.4)
  }
  for (const s of [-1, 1]) for (const z of [-0.23, 0.23]) b.box('metal', '#6a7075', s * (len / 2 - 0.02), 0, z, 0.04, h, 0.04)
}
