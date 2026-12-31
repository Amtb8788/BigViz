// Asset library (public/library): scanned surfaces, photographed skies, people and a robot dog.
// Used by the realistic style only. Everything has a procedural fallback, so a missing folder
// or a failed file degrades the look but never breaks a scene.
// Sources and licences: public/library/SOURCES.md

import * as THREE from 'three'

export const PEOPLE = ['worker-a', 'worker-b', 'guard', 'office-m', 'office-f']

const state = { base: null, on: false }
const textures = new Map()
/** file -> how to load it again; failed files are retried by the next loadLibrary() */
const failed = new Map()
const models = new Map()
let motion = null
const pending = new Set()

const loader = new THREE.ImageLoader()

/** one-pixel image: what a missing file looks like (flat colour instead of black or invisible) */
function pixel([r, g, b]) {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g2 = c.getContext('2d')
  g2.fillStyle = `rgb(${r},${g},${b})`
  g2.fillRect(0, 0, 1, 1)
  return c
}

/** keep `job` in the list libraryReady() waits for until it settles */
function track(job) {
  pending.add(job)
  job.finally(() => pending.delete(job))
}

function fill(t, file, blank) {
  track(loader.loadAsync(state.base + file).then((img) => {
    t.image = img
    failed.delete(file)
  }).catch(() => {
    console.warn(`library: ${file} failed to load`)
    t.image = pixel(blank)
    failed.set(file, () => fill(t, file, blank))
  }).then(() => { t.needsUpdate = true }))
}

/** did this file fail? (the sky falls back to the computed one) */
export const libraryFailed = (file) => failed.has(file)

/**
 * Shared texture handle: usable at once, filled in when the file arrives.
 * @param {{ blank?: number[] }} o blank: 0-255 RGB used instead when the file cannot be loaded
 */
export function libraryTexture(file, { srgb = false, wrap = true, flipY = true, mips = true, blank = [128, 128, 128] } = {}) {
  if (textures.has(file)) return textures.get(file)
  const t = new THREE.Texture()
  t.name = file
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.wrapT = wrap === true ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.anisotropy = 8
  t.flipY = flipY
  t.generateMipmaps = mips
  if (!mips) t.minFilter = THREE.LinearFilter
  textures.set(file, t)
  fill(t, file, blank)
  return t
}

/** true once loadLibrary() found the folder */
export const libraryOn = () => state.on

/** resolves when every texture requested so far is ready (or failed) */
export async function libraryReady() {
  while (pending.size) await Promise.all(pending)
}

export const libraryModel = (id) => models.get(id)
export const libraryMotion = () => motion

/**
 * Load the models and clips; textures follow on demand while the scene is built.
 * @param {{ base?: string }} o folder URL that contains `library/`
 */
export async function loadLibrary({ base = '/' } = {}) {
  const root = `${base.replace(/\/?$/, '/')}library/`
  if (state.on && state.base === root) {
    const again = [...failed.values()]
    failed.clear()
    await Promise.all(again.map((load) => load()))
    return true
  }
  state.base = root
  state.on = false
  try {
    const res = await fetch(`${root}people/motion.json`)
    // static servers may answer unknown paths with index.html
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return false
    motion = await res.json()
  } catch { return false }
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const gltf = new GLTFLoader()
  const files = [...PEOPLE.map((id) => [id, `people/${id}.glb`]), ['robot-dog', 'robot-dog.glb']]
  const model = async (id, file) => {
    try {
      models.set(id, rigTemplate((await gltf.loadAsync(root + file)).scene))
    } catch (err) {
      console.warn(`library: ${file} failed to load, using the procedural model`, err?.message || err)
      failed.set(file, () => model(id, file))
    }
  }
  await Promise.all(files.map((f) => model(...f)))
  state.on = true
  return true
}

/** glTF scene -> { bones: [{ name, parent, position }], inverses, lods: [BufferGeometry] } */
function rigTemplate(scene) {
  const lods = []
  let skeleton = null
  scene.traverse((o) => { if (o.isSkinnedMesh) { lods.push([o.name, o.geometry]); skeleton = o.skeleton } })
  lods.sort((a, b) => (a[0] < b[0] ? -1 : 1))
  return {
    bones: skeleton.bones.map((b) => ({ name: b.name, parent: b.parent?.isBone ? b.parent.name : null, position: b.position.clone() })),
    inverses: skeleton.boneInverses,
    lods: lods.map((l) => l[1])
  }
}

/** LOD switch distances (m) for a figure about 1.8 m tall */
const LOD_AT = [0, 26]
const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6)

/**
 * New instance of a library rig: two-level skinned mesh on fresh bones.
 * @returns {{ root: THREE.Group, bones: Record<string, THREE.Bone>, meshes: THREE.SkinnedMesh[] }}
 */
export function buildRig(id, material) {
  const tpl = models.get(id)
  const bones = {}
  const list = tpl.bones.map((b) => {
    const o = new THREE.Bone()
    o.name = b.name
    o.position.copy(b.position)
    o.userData.dynamic = true
    bones[b.name] = o
    return o
  })
  const root = new THREE.Group()
  tpl.bones.forEach((b, i) => (b.parent ? bones[b.parent] : root).add(list[i]))
  const skeleton = new THREE.Skeleton(list, tpl.inverses)
  const lod = new THREE.LOD()
  lod.name = 'body'
  lod.userData.dynamic = true
  const meshes = tpl.lods.map((geo, i) => {
    const m = new THREE.SkinnedMesh(geo, material)
    m.name = `body.lod${i}`
    m.castShadow = true
    m.receiveShadow = true
    m.userData.keep = true
    // fixed bounds: computing them would skin every vertex on the CPU
    m.boundingSphere = SPHERE.clone()
    m.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.2, 1))
    m.bind(skeleton, new THREE.Matrix4())
    lod.addLevel(m, LOD_AT[i])
    return m
  })
  root.add(lod)
  return { root, bones, meshes }
}
