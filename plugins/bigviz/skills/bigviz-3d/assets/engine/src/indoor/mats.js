// Indoor materials: floor finishes, wood, fabric, screens and equipment fronts, all drawn on
// canvas, so no files are needed. A cut-open floor has no ceiling lamps left, therefore every
// material carries a share of its own colour as light (uLight), raised after dark.

import * as THREE from 'three'
import { makeCanvas, toTexture, fbm, normalFromHeight, fieldToCanvas } from '../render/textures.js'
import { createRng } from '../core/rng.js'
import { patchShader } from '../render/patch.js'

/** 0..1 share of the surface colour that glows: the room lighting of an opened floor */
export const roomLight = { value: 0.1 }

/** let a material light itself with `roomLight` */
export function litIndoors(m) {
  return patchShader(m, 'indoor', (sh) => {
    sh.uniforms.uLight = roomLight
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLight;')
  })
}

const px = (n) => Math.round(n)
const rgb = (c, d = 0) => `rgb(${c.map((v) => px(Math.max(0, Math.min(255, v + d)))).join()})`

function draw(size, seed, paint) {
  const c = makeCanvas(size)
  paint(c.getContext('2d'), size, createRng(seed))
  return c
}

/** woven / speckled noise over the whole canvas */
function grain(g, S, rng, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rng.chance(0.5) ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`
    g.fillRect(rng.int(0, S), rng.int(0, S), rng.int(1, 3), 1)
  }
}

const carpet = (a, b, seed) => () => draw(512, seed, (g, S, rng) => {
  // four 0.5 m tiles, laid quarter-turned like real carpet tiles
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * (S / 4), y = Math.floor(i / 4) * (S / 4)
    g.fillStyle = rgb((i + Math.floor(i / 4)) % 2 ? a : b, rng.range(-4, 4))
    g.fillRect(x, y, S / 4, S / 4)
    g.strokeStyle = 'rgba(0,0,0,0.12)'
    g.strokeRect(x + 0.5, y + 0.5, S / 4 - 1, S / 4 - 1)
    g.globalAlpha = 0.1
    for (let k = 0; k < 32; k++) { g.fillStyle = k % 2 ? '#fff' : '#000'; if ((i + Math.floor(i / 4)) % 2) g.fillRect(x + k * 4, y, 1, S / 4); else g.fillRect(x, y + k * 4, S / 4, 1) }
    g.globalAlpha = 1
  }
  grain(g, S, rng, 9000, 0.07)
})

const planks = (base, seed) => () => draw(1024, seed, (g, S, rng) => {
  const rows = 14
  const h = S / rows
  for (let r = 0; r < rows; r++) {
    const shift = rng.range(0, S)
    for (const [x, w] of [[0, S * 0.45], [S * 0.45, S * 0.55]]) for (const wrap of [0, -S]) {
      const seedShade = createRng(seed * 31 + r * 7 + (x ? 1 : 0))
      g.fillStyle = rgb(base, seedShade.range(-16, 14))
      g.fillRect(x + shift + wrap, r * h, w - 1.5, h - 1.5)
      g.strokeStyle = 'rgba(60,34,14,0.13)'
      for (let k = 0; k < 9; k++) {
        const y = r * h + seedShade.range(2, h - 3)
        g.beginPath()
        g.moveTo(x + shift + wrap, y)
        g.bezierCurveTo(x + shift + wrap + w * 0.3, y + seedShade.range(-4, 4), x + shift + wrap + w * 0.6, y + seedShade.range(-4, 4), x + shift + wrap + w, y)
        g.stroke()
      }
    }
  }
})

const slabs = (base, n, seam, seed, veins = 0) => () => draw(1024, seed, (g, S, rng) => {
  const s = S / n
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * s, y = Math.floor(i / n) * s
    g.fillStyle = rgb(base, rng.range(-5, 5))
    g.fillRect(x, y, s, s)
    g.save()
    g.beginPath(); g.rect(x, y, s, s); g.clip()
    for (let k = 0; k < veins; k++) {
      g.strokeStyle = `rgba(${rng.chance(0.5) ? '255,255,255' : '96,92,88'},${rng.range(0.05, 0.2)})`
      g.lineWidth = rng.range(0.6, 3)
      g.beginPath()
      let u = x + rng.range(-s * 0.2, s), v = y
      g.moveTo(u, v)
      while (v < y + s) { u += rng.range(-s * 0.09, s * 0.16); v += rng.range(s * 0.05, s * 0.16); g.lineTo(u, v) }
      g.stroke()
    }
    g.restore()
    g.fillStyle = seam
    g.fillRect(x, y, s, 2); g.fillRect(x, y, 2, s)
  }
  grain(g, S, rng, 7000, 0.03)
})

const raised = () => draw(512, 5, (g, S, rng) => {
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * (S / 4), y = Math.floor(i / 4) * (S / 4)
    g.fillStyle = rgb([196, 200, 203], rng.range(-4, 4))
    g.fillRect(x, y, S / 4, S / 4)
    if (i % 4 === 1) { g.fillStyle = 'rgba(30,36,42,0.75)'; for (let a = 0; a < 11; a++) for (let b = 0; b < 11; b++) g.fillRect(x + 12 + a * 10, y + 12 + b * 10, 4, 4) }
    g.fillStyle = 'rgba(70,76,82,0.8)'
    g.fillRect(x, y, S / 4, 2); g.fillRect(x, y, 2, S / 4)
  }
})

const poured = (base, seed) => () => {
  const n = fbm(256, { scale: 4, seed })
  return fieldToCanvas(256, (i) => base.map((v) => v + (n[i] - 0.5) * 26))
}

const rubber = () => draw(256, 9, (g, S, rng) => {
  g.fillStyle = '#3a3d41'
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < 900; i++) { g.fillStyle = rng.pick(['#5d6268', '#4b8fb0', '#2b2d30', '#747a80']); g.fillRect(rng.int(0, S), rng.int(0, S), 2, 2) }
})

/** floor finish -> [canvas, metres per tile, roughness] */
const FLOORS = {
  carpet: [carpet([104, 112, 122], [94, 102, 113], 11), 2, 0.96],
  carpetWarm: [carpet([128, 116, 104], [118, 106, 95], 12), 2, 0.96],
  wood: [planks([176, 134, 92], 13), 2.4, 0.5],
  stone: [slabs([206, 201, 192], 2, 'rgba(120,114,104,0.6)', 14, 9), 2.4, 0.22],
  tile: [slabs([214, 216, 214], 4, 'rgba(130,134,134,0.7)', 15, 1), 2.4, 0.3],
  corridor: [slabs([184, 184, 180], 3, 'rgba(112,112,108,0.6)', 16, 3), 2.7, 0.3],
  epoxy: [poured([148, 158, 156], 17), 6, 0.35],
  raised: [raised, 2.4, 0.4],
  rubber: [rubber, 1.2, 0.95]
}

/** cells of the picture atlas (4 x 4): what a monitor, wall screen or equipment front shows */
export const CELL = { code: 0, sheet: 1, chart: 2, mail: 3, map: 4, dash: 5, slide: 6, cams: 7, rack: 8, panel: 9, books: 10, vend: 11, tv: 12, art: 13, board: 14, fridge: 15 }

const PAINT = {
  code(g, s, rng) {
    g.fillStyle = '#12181f'; g.fillRect(0, 0, s, s)
    for (let y = 14; y < s - 8; y += 11) { let x = 14 + rng.int(0, 3) * 12; for (let k = 0; k < rng.int(1, 5); k++) { const w = rng.int(10, 52); g.fillStyle = rng.pick(['#7cc7ff', '#e6c07b', '#98c379', '#c9d3dd', '#c678dd']); g.fillRect(x, y, w, 4); x += w + 7 } }
  },
  sheet(g, s, rng) {
    g.fillStyle = '#eef2f5'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#2c7a4b'; g.fillRect(0, 0, s, 22)
    for (let y = 30; y < s; y += 15) for (let x = 8; x < s; x += 42) { g.fillStyle = 'rgba(40,60,80,0.14)'; g.fillRect(x, y + 11, 40, 1); if (rng.chance(0.75)) { g.fillStyle = '#6b7885'; g.fillRect(x + 4, y + 3, rng.int(12, 32), 4) } }
  },
  chart(g, s, rng) {
    g.fillStyle = '#f7f9fb'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 9; i++) { const h = rng.int(30, 130); g.fillStyle = i % 3 ? '#4d8fd6' : '#f0a24a'; g.fillRect(22 + i * 24, s - 26 - h, 15, h) }
    g.strokeStyle = '#d0547a'; g.lineWidth = 4; g.beginPath(); g.moveTo(22, 120); for (let i = 1; i < 9; i++) g.lineTo(22 + i * 27, rng.int(36, 120)); g.stroke()
  },
  mail(g, s, rng) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#e7edf4'; g.fillRect(0, 0, 70, s)
    for (let y = 12; y < s; y += 22) { g.fillStyle = '#4f7fb8'; g.fillRect(10, y, 44, 5); g.fillStyle = '#3b4650'; g.fillRect(84, y, rng.int(40, 90), 5); g.fillStyle = '#aab4be'; g.fillRect(84, y + 9, rng.int(80, 150), 4) }
  },
  map(g, s, rng) {
    g.fillStyle = '#0a2038'; g.fillRect(0, 0, s, s)
    g.strokeStyle = 'rgba(86,212,255,0.55)'
    for (let i = 0; i < 16; i++) { g.lineWidth = rng.range(1, 3); g.beginPath(); g.moveTo(rng.int(0, s), 0); g.lineTo(rng.int(0, s), s); g.moveTo(0, rng.int(0, s)); g.lineTo(s, rng.int(0, s)); g.stroke() }
    for (let i = 0; i < 24; i++) { g.fillStyle = rng.pick(['#45d99a', '#ffb547', '#56d4ff']); g.beginPath(); g.arc(rng.int(8, s - 8), rng.int(8, s - 8), 4, 0, 7); g.fill() }
  },
  dash(g, s, rng) {
    g.fillStyle = '#071a30'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 6; i++) {
      const x = 8 + (i % 3) * 82, y = 30 + Math.floor(i / 3) * 112
      g.fillStyle = 'rgba(60,140,210,0.25)'; g.fillRect(x, y, 76, 104)
      g.fillStyle = '#7fe2ff'; g.fillRect(x + 6, y + 6, 34, 5)
      for (let k = 0; k < 7; k++) { const h = rng.int(8, 64); g.fillStyle = k % 2 ? '#2fa8e6' : '#45d99a'; g.fillRect(x + 8 + k * 9, y + 96 - h, 6, h) }
    }
    g.fillStyle = '#bfe9ff'; g.fillRect(70, 10, 116, 10)
  },
  slide(g, s) {
    g.fillStyle = '#f4f7fb'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#1d5fa8'; g.fillRect(0, 0, s, 50)
    g.fillStyle = '#fff'; g.fillRect(18, 20, 130, 11)
    g.fillStyle = '#8fa3b8'; for (let y = 80; y < 200; y += 24) g.fillRect(18, y, 100, 8)
    g.fillStyle = '#4d8fd6'; g.beginPath(); g.moveTo(186, 140); g.arc(186, 140, 46, 0, 4.2); g.fill()
    g.fillStyle = '#f0a24a'; g.beginPath(); g.moveTo(186, 140); g.arc(186, 140, 46, 4.2, 6.28); g.fill()
  },
  cams(g, s, rng) {
    for (let i = 0; i < 9; i++) {
      const x = (i % 3) * (s / 3), y = Math.floor(i / 3) * (s / 3), w = s / 3
      const f = g.createLinearGradient(x, y, x, y + w); f.addColorStop(0, rng.pick(['#5f7486', '#6d7a70', '#7a7468'])); f.addColorStop(1, '#23292f')
      g.fillStyle = f; g.fillRect(x + 1, y + 1, w - 2, w - 2)
      for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(${rng.pick(['220,225,230', '30,34,38'])},0.5)`; g.fillRect(x + rng.int(4, 60), y + rng.int(30, 56), rng.int(6, 18), rng.int(8, 22)) }
      g.fillStyle = '#ff5d62'; g.fillRect(x + 6, y + 6, 5, 5)
    }
  },
  rack(g, s, rng) {
    g.fillStyle = '#16191d'; g.fillRect(0, 0, s, s)
    for (let y = 8; y < s - 8; y += 15) {
      g.fillStyle = '#262b31'; g.fillRect(16, y, s - 32, 12)
      g.fillStyle = '#0d0f12'; g.fillRect(64, y + 3, 120, 6)
      for (let k = 0; k < 4; k++) if (rng.chance(0.8)) { g.fillStyle = rng.pick(['#3dff9c', '#3dff9c', '#52b6ff', '#ffb547']); g.fillRect(24 + k * 9, y + 4, 4, 4) }
    }
  },
  panel(g, s, rng) {
    g.fillStyle = '#c9ced1'; g.fillRect(0, 0, s, s)
    g.strokeStyle = '#8b9296'; g.lineWidth = 3; g.strokeRect(8, 8, s - 16, s - 16)
    for (let i = 0; i < 3; i++) { g.fillStyle = '#20262b'; g.fillRect(36 + i * 64, 34, 46, 34); g.fillStyle = '#6cf0b0'; g.fillRect(42 + i * 64, 46, 30, 8) }
    for (let i = 0; i < 6; i++) { g.fillStyle = rng.pick(['#35d07f', '#e2483d', '#f2b51c']); g.beginPath(); g.arc(50 + i * 32, 102, 8, 0, 7); g.fill() }
    g.fillStyle = '#4c5358'; g.fillRect(s / 2 - 16, 140, 32, 70)
  },
  books(g, s, rng) {
    g.fillStyle = '#6d5136'; g.fillRect(0, 0, s, s)
    for (let r = 0; r < 4; r++) { let x = 6; while (x < s - 12) { const w = rng.int(6, 15), h = rng.int(38, 54); g.fillStyle = rng.chance(0.12) ? '#6d5136' : rng.pick(['#b23b3b', '#2f5d8c', '#e8dcc0', '#3d7a5a', '#d9a441', '#59506e', '#c9ced1', '#384048']); g.fillRect(x, r * 64 + 60 - h, w, h); x += w + 1 } g.fillStyle = '#4d3824'; g.fillRect(0, r * 64 + 60, s, 4) }
  },
  vend(g, s, rng) {
    g.fillStyle = '#4a5863'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#eef4f6'; g.fillRect(18, 18, 164, 180)
    for (let r = 0; r < 5; r++) for (let k = 0; k < 8; k++) { g.fillStyle = rng.pick(['#e2483d', '#2f8fd0', '#f2b51c', '#35a56a', '#7a4fae', '#ffffff']); g.fillRect(24 + k * 20, 24 + r * 35, 13, 25) }
    g.fillStyle = '#23272b'; g.fillRect(196, 40, 42, 80)
  },
  tv(g, s) {
    const f = g.createLinearGradient(0, 0, 0, s); f.addColorStop(0, '#4f9ad8'); f.addColorStop(0.55, '#e8c79a'); f.addColorStop(0.56, '#2f6d5a'); f.addColorStop(1, '#1b3d38')
    g.fillStyle = f; g.fillRect(0, 0, s, s)
  },
  art(g, s, rng) {
    g.fillStyle = '#ece6da'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 8; i++) { g.fillStyle = rng.pick(['#d98f5c', '#2f5d6e', '#e3c39a', '#8c3f3a', '#7d9a86']); g.globalAlpha = 0.8; g.beginPath(); g.arc(rng.int(20, s - 20), rng.int(20, s - 20), rng.int(18, 64), 0, 7); g.fill() }
    g.globalAlpha = 1
  },
  board(g, s, rng) {
    g.fillStyle = '#fbfcfc'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 9; i++) { g.strokeStyle = rng.pick(['#2d63b8', '#c23c3c', '#2f8a56', '#30363c']); g.lineWidth = 3; g.beginPath(); const x = rng.int(10, 150), y = rng.int(16, s - 20); g.moveTo(x, y); g.bezierCurveTo(x + 24, y - 10, x + 44, y + 12, x + rng.int(50, 90), y); g.stroke() }
  },
  fridge(g, s) {
    g.fillStyle = '#dfe3e5'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#a7aeb2'; g.fillRect(0, s * 0.4, s, 4); g.fillRect(s - 30, 40, 8, 50); g.fillRect(s - 30, s * 0.46, 8, 80)
  }
}

const maps = new Map()
const once = (k, f) => { if (!maps.has(k)) maps.set(k, f()); return maps.get(k) }

/** 4 x 4 cells of 256 px */
const atlas = () => once('atlas', () => {
  const S = 256
  const c = makeCanvas(S * 4)
  const g = c.getContext('2d')
  for (const [name, i] of Object.entries(CELL)) {
    g.save()
    g.translate((i % 4) * S, Math.floor(i / 4) * S)
    g.beginPath(); g.rect(0, 0, S, S); g.clip()
    PAINT[name](g, S, createRng(100 + i))
    g.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
})

/** uv rectangle [u0, v0, u1, v1] of an atlas cell */
export function cellUv(name) {
  const i = CELL[name]
  const e = 0.004
  const x = (i % 4) / 4, y = 1 - Math.floor(i / 4) / 4
  return [x + e, y - 0.25 + e, x + 0.25 - e, y - e]
}

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o })
const weave = () => once('weave', () => toTexture(normalFromHeight(fbm(256, { scale: 48, octaves: 2, seed: 3 }), 256, 3)))

const MAKE = {
  paint: () => std({ roughness: 0.55 }),
  wall: () => std({ roughness: 0.92 }),
  cloth: () => std({ roughness: 0.95, normalMap: weave(), normalScale: new THREE.Vector2(0.5, 0.5) }),
  metal: () => std({ roughness: 0.34, metalness: 0.75 }),
  wood: () => std({ roughness: 0.55, map: once('floor:wood', () => toTexture(FLOORS.wood[0](), { srgb: true })) }),
  leaf: () => std({ roughness: 0.7, side: THREE.DoubleSide }),
  print: () => std({ roughness: 0.5, map: atlas() }),
  screen: () => std({ roughness: 0.25, color: '#0c0f12', map: atlas(), emissive: '#ffffff', emissiveMap: atlas(), emissiveIntensity: 0.75 }),
  lamp: () => std({ color: '#fff4e0', emissive: '#fff0d8', emissiveIntensity: 1.25 }),
  glass: () => std({ color: '#c4dbe2', roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.24, depthWrite: false, envMapIntensity: 1.3, side: THREE.DoubleSide }),
  clearPane: () => std({ color: '#9fc0cc', roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.5, side: THREE.DoubleSide })
}

const cache = new Map()
/** @param {string} key a name of MAKE, or `floor:<finish>` */
export function indoorMat(key) {
  if (cache.has(key)) return cache.get(key)
  let m
  if (key.startsWith('floor:')) {
    const [paint, metres, roughness] = FLOORS[key.slice(6)]
    m = std({ roughness, map: once(key, () => toTexture(paint(), { srgb: true })) })
    m.userData.metres = metres
  } else m = MAKE[key]()
  m.name = `indoor.${key}`
  if (key !== 'screen' && key !== 'lamp' && !m.transparent) litIndoors(m)
  cache.set(key, m)
  return m
}
/** every key indoorMat() knows */
export const INDOOR_KEYS = [...Object.keys(MAKE), ...Object.keys(FLOORS).map((f) => `floor:${f}`)]
export const floorMetres = (finish) => FLOORS[finish][1]
