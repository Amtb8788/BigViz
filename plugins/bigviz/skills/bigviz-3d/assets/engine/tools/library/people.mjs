// Microsoft Rocketbox avatar (FBX) -> library/people/<id>.glb on the engine's own rig.
// node people.mjs <assets>/people <out dir>
// The avatar is re-posed (arms and legs straight down), its skin is baked in that pose and its
// 81 bones are folded into the engine joints, which have no rest rotation. The same animators
// therefore drive scanned people and procedural ones. The walk / idle clips become joint
// rotations relative to that pose (motion.json).

import fs from 'node:fs'
import path from 'node:path'
import './node-shim.mjs'
import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { weld, simplify, packWeights } from './mesh.mjs'
import { writeGlb } from './glb.mjs'

const [src, out] = process.argv.slice(2)
const PEOPLE = {
  'worker-a': 'Construction_Male_01', 'worker-b': 'Construction_Male_04', guard: 'Security_Male_01',
  'office-m': 'Business_Male_01', 'office-f': 'Business_Female_01'
}
/** atlas cells: [x, y, w, h] in 0..1 from the top-left; must match people.py */
const CELL = {
  body: [0, 0, 0.5, 1], head: [0.5, 0, 0.375, 0.75], helmet: [0.5, 0.75, 0.25, 0.25],
  tools: [0.75, 0.75, 0.125, 0.25], equipment: [0.5, 0.75, 0.25, 0.25], opacity: [0.875, 0, 0.125, 0.25],
  vest: [0.875, 0.25, 0.125, 0.375]
}
/** site workers get a reflective vest: the torso skin again, pushed outwards */
const VEST = { 'worker-a': 0.016, 'worker-b': 0.016 }
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const load = (f) => { const b = fs.readFileSync(f); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '') }
const bonesOf = (g) => { const m = new Map(); g.traverse((o) => { if (o.isBone && !m.has(o.name)) m.set(o.name, o) }); return m }

/** aim bone -> child along `dir` (world) by the shortest arc */
function aim(b, child, dir) {
  const from = child.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize()
  turn(b, new THREE.Quaternion().setFromUnitVectors(from, dir.normalize()).multiply(b.getWorldQuaternion(new THREE.Quaternion())))
}
function turn(b, world) {
  b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world))
  b.updateMatrixWorld(true)
}

function restPose(B) {
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const g = (n) => B.get(`Bip01_${s}_${n}`)
    const flat = g('Foot').getWorldQuaternion(new THREE.Quaternion())
    aim(g('UpperArm'), g('Forearm'), V(k * 0.12, -1, 0))
    aim(g('Forearm'), g('Hand'), V(k * 0.04, -1, 0.03))
    aim(g('Thigh'), g('Calf'), V(k * 0.02, -1, 0))
    aim(g('Calf'), g('Foot'), V(0, -1, -0.02))
    turn(g('Foot'), flat)
  }
}

/** source bone -> [[engine joint, share], ...] */
function fold(name) {
  const n = name.replace('Bip01_', '')
  const S = /^R_/.test(n) ? 'R' : 'L'
  if (/Thigh/.test(n)) return [[`leg${S}`, 1]]
  if (/Calf/.test(n)) return [[`knee${S}`, 1]]
  if (/Foot|Toe/.test(n)) return [[`foot${S}`, 1]]
  if (/UpperArm/.test(n)) return [[`arm${S}`, 1]]
  if (/Forearm/.test(n)) return [[`elbow${S}`, 1]]
  if (/Hand|Finger/.test(n)) return [[S === 'R' ? 'hand' : 'handL', 1]]
  if (n === 'Neck') return [['spine', 0.5], ['head', 0.5]]
  if (n === 'Bip01' || n === 'Pelvis') return [['hips', 1]]
  if (n === 'Spine') return [['hips', 0.5], ['spine', 0.5]]
  if (/Spine|Clavicle/.test(n)) return [['spine', 1]]
  return [['head', 1]]
}

const JOINTS = [
  ['hips', null], ['legL', 'hips', 'L_Thigh'], ['kneeL', 'legL', 'L_Calf'], ['footL', 'kneeL', 'L_Foot'],
  ['legR', 'hips', 'R_Thigh'], ['kneeR', 'legR', 'R_Calf'], ['footR', 'kneeR', 'R_Foot'],
  ['spine', 'hips', 'Spine'], ['head', 'spine', 'Head'],
  ['armL', 'spine', 'L_UpperArm'], ['elbowL', 'armL', 'L_Forearm'], ['handL', 'elbowL', 'L_Hand'],
  ['armR', 'spine', 'R_UpperArm'], ['elbowR', 'armR', 'R_Forearm'], ['hand', 'elbowR', 'R_Hand'], ['carry', 'spine']
]

function bake(mesh) {
  const g = mesh.geometry
  mesh.skeleton.update()
  const n = g.attributes.position.count
  const m = { position: [], normal: [], uv: [], joints: [], weights: [] }
  const part = new Array(n)
  for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) part[i] = mesh.material[gr.materialIndex].name.replace(/^.*?_/, '')
  const jid = new Map(JOINTS.map(([j], i) => [j, i]))
  const p = V(), nn = V(), acc = V(), M = new THREE.Matrix4(), N = new THREE.Matrix3()
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g.attributes.position, i)
    mesh.applyBoneTransform(i, p)
    p.applyMatrix4(mesh.matrixWorld)
    nn.fromBufferAttribute(g.attributes.normal, i)
    acc.set(0, 0, 0)
    const pairs = []
    for (let k = 0; k < 4; k++) {
      const w = g.attributes.skinWeight.getComponent(i, k)
      if (!w) continue
      const b = g.attributes.skinIndex.getComponent(i, k)
      M.fromArray(mesh.skeleton.boneMatrices, b * 16).multiply(mesh.bindMatrix)
      acc.addScaledVector(nn.clone().applyMatrix3(N.setFromMatrix4(M)), w)
      for (const [j, s] of fold(mesh.skeleton.bones[b].name)) pairs.push([jid.get(j), w * s])
    }
    acc.normalize()
    const c = CELL[part[i]]
    if (!c) throw new Error(`no atlas cell for ${part[i]}`)
    m.position.push(p.x / 100, p.y / 100, p.z / 100)
    m.normal.push(acc.x, acc.y, acc.z)
    m.uv.push(c[0] + g.attributes.uv.getX(i) * c[2], c[1] + (1 - g.attributes.uv.getY(i)) * c[3])
    const pw = packWeights(pairs)
    m.joints.push(...pw.joints)
    m.weights.push(...pw.weights)
  }
  return m
}

function addVest(m, gap) {
  const spine = JOINTS.findIndex(([j]) => j === 'spine'), hips = 0
  const n = m.position.length / 3
  const torso = (i) => {
    let w = 0
    for (let k = 0; k < 4; k++) if ([spine, hips].includes(m.joints[i * 4 + k])) w += m.weights[i * 4 + k]
    const [x, y, z] = m.position.slice(i * 3, i * 3 + 3)
    const collar = (z > 0 && y > 1.35 && Math.abs(x) < (y - 1.35) * 0.7 + 0.015) || (y > 1.44 && Math.abs(x) < 0.07)
    return w > (y > 1.3 ? 70 : 150) && y > 1.0 && y < 1.52 && Math.hypot(x, z) > 0.06 && !collar && m.uv[i * 2] < 0.5
  }
  const c = CELL.vest
  for (let t = 0; t < n; t += 3) {
    if (![0, 1, 2].every((k) => torso(t + k))) continue
    // cylinder mapping around the chest; keep the seam (at the back) on one side per triangle
    const u = [0, 1, 2].map((k) => Math.atan2(m.position[(t + k) * 3], m.position[(t + k) * 3 + 2]) / (2 * Math.PI) + 0.5)
    if (Math.max(...u) - Math.min(...u) > 0.5) for (let k = 0; k < 3; k++) if (u[k] < 0.5) u[k] = 1
    for (let k = 0; k < 3; k++) {
      const i = t + k
      const p = m.position.slice(i * 3, i * 3 + 3), nn = m.normal.slice(i * 3, i * 3 + 3)
      m.position.push(p[0] + nn[0] * gap, p[1] + nn[1] * gap * Math.max(0.3, nn[1]), p[2] + nn[2] * gap)
      m.normal.push(...nn)
      m.uv.push(c[0] + (0.02 + u[k] * 0.96) * c[2], c[1] + (0.02 + (1.52 - p[1]) / 0.54 * 0.96) * c[3])
      m.joints.push(...m.joints.slice(i * 4, i * 4 + 4))
      m.weights.push(...m.weights.slice(i * 4, i * 4 + 4))
    }
  }
}

async function person(id, name) {
  const g = load(path.join(src, name, `${name}.fbx`))
  g.updateMatrixWorld(true)
  const B = bonesOf(g)
  restPose(B)
  let mesh
  g.traverse((o) => { if (o.isSkinnedMesh) mesh = o })
  const m = bake(mesh)
  let floor = Infinity
  for (let i = 1; i < m.position.length; i += 3) floor = Math.min(floor, m.position[i])
  for (let i = 1; i < m.position.length; i += 3) m.position[i] -= floor
  if (VEST[id]) addVest(m, VEST[id])
  const bones = JOINTS.map(([name, parent, from]) => {
    let w = [0, 0, 0]
    if (from) { const p = B.get(`Bip01_${from}`).getWorldPosition(V()); w = [p.x / 100, p.y / 100 - floor, p.z / 100] }
    if (/^hand/.test(name)) w[1] -= 0.07 // grip point in the palm
    if (name === 'carry') w = [0, 1.3, 0.36]
    return { name, parent, world: w }
  })
  const full = weld(m)
  const lods = [await simplify(full, VEST[id] ? 6000 : 5200, { error: 0.02 }), await simplify(full, VEST[id] ? 1600 : 1300, { error: 0.2 })]
  const glb = writeGlb({ name: id, bones, lods, material: { roughness: 0.82 } })
  fs.writeFileSync(path.join(out, `${id}.glb`), glb)
  console.log(id, 'tris', full.index.length / 3, lods.map((l) => l.index.length / 3), 'verts', lods.map((l) => l.position.length / 3), `${(glb.length / 1024) | 0} KB`)
  return { bones, rest: new Map([...B].map(([k, b]) => [k, b.getWorldQuaternion(new THREE.Quaternion())])) }
}

/** clip -> per joint local rotations relative to the rest pose, looped, feet on the floor */
function motion(file, rig, frames) {
  const g = load(path.join(src, 'clips', file))
  const clip = g.animations[0]
  const mixer = new THREE.AnimationMixer(g)
  mixer.clipAction(clip).play()
  const B = bonesOf(g)
  const q = Object.fromEntries(JOINTS.filter(([, , f]) => f && !['hand', 'handL'].includes(f)).map(([j]) => [j, []]))
  delete q.hand; delete q.handL
  const y = []
  const at = new Map(rig.bones.map((b) => [b.name, b]))
  const z = []
  const r4 = (v) => Math.round(v * 1e4) / 1e4
  for (let f = 0; f <= frames; f++) {
    mixer.setTime(Math.min(clip.duration * 0.99999, (clip.duration * f) / frames))
    g.updateMatrixWorld(true)
    z.push(B.get('Bip01').getWorldPosition(V()).z / 100)
    if (f === frames) break
    const D = { hips: new THREE.Quaternion() }
    const W = { hips: V() }
    let low = Infinity
    for (const [j, parent, from] of JOINTS) {
      if (!from) continue
      D[j] = B.get(`Bip01_${from}`).getWorldQuaternion(new THREE.Quaternion()).multiply(rig.rest.get(`Bip01_${from}`).clone().invert())
      if (/^spine$/.test(j)) D[j] = B.get('Bip01_Spine2').getWorldQuaternion(new THREE.Quaternion()).multiply(rig.rest.get('Bip01_Spine2').clone().invert())
      const a = at.get(j).world, b = at.get(parent).world
      W[j] = W[parent].clone().add(V(a[0] - b[0], a[1] - b[1], a[2] - b[2]).applyQuaternion(D[parent]))
      if (/^foot/.test(j)) for (const pz of [-0.07, 0.15]) low = Math.min(low, W[j].clone().add(V(0, -a[1], pz).applyQuaternion(D[j])).y)
      if (q[j]) { const l = D[parent].clone().invert().multiply(D[j]); if (l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w); q[j].push(r4(l.x), r4(l.y), r4(l.z), r4(l.w)) }
    }
    y.push(r4(-low))
  }
  return { duration: r4(clip.duration), stride: r4(Math.abs(z[frames] - z[0])), frames, y, q }
}

fs.mkdirSync(out, { recursive: true })
const rigs = {}
for (const [id, name] of Object.entries(PEOPLE)) rigs[id] = await person(id, name)
const m = { walk: motion('m_walk_neutral.max.fbx', rigs['worker-a'], 24), idle: motion('m_idle_neutral_01.max.fbx', rigs['worker-a'], 32) }
fs.writeFileSync(path.join(out, 'motion.json'), JSON.stringify(m))
console.log('walk', m.walk.duration, 'stride', m.walk.stride, 'y', m.walk.y.join(' '), 'legL0', m.walk.q.legL.slice(0, 4), 'idle', m.idle.duration, m.idle.y.slice(0, 4))
