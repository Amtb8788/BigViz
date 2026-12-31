// Many trees in few draw calls: a handful of grown trees, instanced over the given spots.
// Params: { spots: [[x, z, h?], ...], y?, kind?, variants?, seed?, pit?, far? }
// far: trees no camera gets close to (few large leaf cards, no shadow from the trunk)

import * as THREE from 'three'
import { realTree, realShrub, leafMaterial } from './trees.js'
import { createRng } from '../core/rng.js'

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _p = new THREE.Vector3()
const Y = new THREE.Vector3(0, 1, 0)

function instance(source, spots, rng, y, nominal, far) {
  const g = new THREE.Group()
  source.updateMatrixWorld(true)
  const place = spots.map(([x, z, h]) => {
    const k = ((h || nominal) / nominal) * rng.range(0.9, 1.12)
    return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromAxisAngle(Y, rng.range(0, Math.PI * 2)), _s.setScalar(k))
  })
  source.traverse((o) => {
    if (!o.isMesh || (far && o.material.name === 'leaves.hi')) return
    const m = new THREE.InstancedMesh(o.geometry, far && o.material.name === 'leaves.lo' ? leafMaterial('all') : o.material, place.length)
    place.forEach((t, i) => m.setMatrixAt(i, _m.multiplyMatrices(t, o.matrixWorld)))
    m.castShadow = o.castShadow
    m.receiveShadow = true
    m.userData.keep = true
    g.add(m)
  })
  return g
}

export function grove({ spots = [], y = 0, kind = 'round', variants = 3, seed = 1, h = 6.5, pit = false, r = 0.8, flowers = 0, far = false } = {}) {
  const rng = createRng(seed * 17 + 5)
  const root = new THREE.Group()
  root.name = `grove.${kind}`
  const groups = Array.from({ length: Math.min(variants, spots.length) }, () => [])
  spots.forEach((s, i) => groups[i % groups.length].push(s))
  groups.forEach((list, i) => {
    const shrub = kind === 'shrub'
    const src = shrub ? realShrub({ seed: seed + i, r, flowers }) : realTree({ kind, seed: seed * 5 + i, h, pit })
    root.add(instance(src.object, list, rng, y, shrub ? 1 : h, far))
  })
  return { object: root, rig: {} }
}
