// Quadruped robot (MuJoCo Menagerie OBJ parts) -> library/robot-dog.glb: one skinned mesh, 13 joints.
// node dog.mjs <assets>/robot-dog <out dir>
// MuJoCo x forward / z up becomes z forward / y up. The maker's logo part (base_1), the
// sticker (base_3) and the lettering cut into the flanks are removed: the licence does not
// allow implying endorsement.

import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { weld, simplify, concat } from './mesh.mjs'
import { writeGlb } from './glb.mjs'
import { closeFlanks } from './panel.mjs'

const [src, out] = process.argv.slice(2)
const TONE = { shell: [0.36, 0.38, 0.41], dark: [0.035, 0.037, 0.042], metal: [0.2, 0.21, 0.23], rubber: [0.02, 0.02, 0.022] }
const L = 0.213, HX = 0.1934, HY = 0.0465, TY = 0.0955, H = 0.445
/** MuJoCo -> engine axes */
const ax = ([x, y, z]) => [y, z, x]

const legs = ['FL', 'FR', 'RL', 'RR'].map((n) => ({ n, fx: n[0] === 'F' ? 1 : -1, sy: n[1] === 'L' ? 1 : -1 }))
const bones = [{ name: 'body', parent: null, world: ax([0, 0, H]) }]
for (const { n, fx, sy } of legs) {
  bones.push({ name: `hip${n}`, parent: 'body', world: ax([fx * HX, sy * HY, H]) })
  bones.push({ name: `thigh${n}`, parent: `hip${n}`, world: ax([fx * HX, sy * (HY + TY), H]) })
  bones.push({ name: `calf${n}`, parent: `thigh${n}`, world: ax([fx * HX, sy * (HY + TY), H - L]) })
}
const jid = new Map(bones.map((b, i) => [b.name, i]))

const EMPTY = () => ({ position: [], normal: [], color: [], joints: [], weights: [], index: [] })
const cache = new Map()
function part(file) {
  if (!cache.has(file)) {
    const g = new OBJLoader().parse(fs.readFileSync(path.join(src, 'assets', `${file}.obj`), 'utf8'))
    const position = [], normal = []
    g.traverse((o) => { if (o.isMesh) { for (const v of o.geometry.attributes.position.array) position.push(v); for (const v of o.geometry.attributes.normal.array) normal.push(v) } })
    cache.set(file, { position, normal })
  }
  return cache.get(file)
}

const flanks = closeFlanks(part('base_4'))
cache.set('shell', flanks.shell)
cache.set('panel-near', flanks.panel(14, 7))
cache.set('panel-far', flanks.panel(3, 3))
console.log('flank fit error (mm)', (flanks.worst * 1000).toFixed(2))

const total = { near: 0, far: 0 }
async function piece(file, bone, tone, near, far, flip, drop = 0) {
  const p = part(file)
  const at = bones[jid.get(bone)].world
  const n = p.position.length / 3
  const m = { position: [], normal: [], color: [], joints: [], weights: [] }
  const q = flip ? new THREE.Quaternion(...flip) : null
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    v.fromArray(p.position, i * 3)
    if (q) v.applyQuaternion(q)
    const w = ax([v.x, v.y, v.z - drop])
    m.position.push(w[0] + at[0], w[1] + at[1], w[2] + at[2])
    v.fromArray(p.normal, i * 3)
    if (q) v.applyQuaternion(q)
    m.normal.push(...ax(v.toArray()))
    m.color.push(...TONE[tone], 1)
    m.joints.push(jid.get(bone), 0, 0, 0)
    m.weights.push(255, 0, 0, 0)
  }
  const w = weld(m)
  const a = near ? await simplify(w, near, { error: 0.02 }) : EMPTY()
  const b = far ? await simplify(w, far, { error: 0.3 }) : EMPTY()
  total.near += a.index.length / 3; total.far += b.index.length / 3
  return [a, b]
}

const jobs = [
  piece('base_0', 'body', 'dark', 1400, 160), piece('base_2', 'body', 'dark', 400, 60), piece('shell', 'body', 'shell', 3600, 360),
  piece('panel-near', 'body', 'shell', 1e6, 0), piece('panel-far', 'body', 'shell', 0, 1e6)
]
for (const { n, fx, sy } of legs) {
  // same half-turns as the source model: about x for the right side, about y for the rear
  const flip = fx > 0 ? (sy > 0 ? null : [1, 0, 0, 0]) : (sy > 0 ? [0, 1, 0, 0] : [0, 0, 1, 0])
  const M = sy > 0 ? '' : '_mirror'
  jobs.push(
    piece('hip_0', `hip${n}`, 'metal', 420, 40, flip), piece('hip_1', `hip${n}`, 'dark', 380, 40, flip),
    piece(`thigh${M}_0`, `thigh${n}`, 'shell', 520, 60), piece(`thigh${M}_1`, `thigh${n}`, 'dark', 320, 40),
    piece(`calf${M}_0`, `calf${n}`, 'dark', 260, 40), piece(`calf${M}_1`, `calf${n}`, 'rubber', 120, 20),
    piece('foot', `calf${n}`, 'rubber', 120, 24, null, L)
  )
}
const parts = await Promise.all(jobs)
const glb = writeGlb({ name: 'robot-dog', bones, lods: [concat(parts.map((p) => p[0])), concat(parts.map((p) => p[1]))], material: { metalness: 0.25, roughness: 0.5 } })
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'robot-dog.glb'), glb)
console.log('robot-dog tris', total, `${(glb.length / 1024) | 0} KB`)
