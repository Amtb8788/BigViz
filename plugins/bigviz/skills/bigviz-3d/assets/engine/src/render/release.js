// Free the GPU side of a scene graph. Materials, textures and geometries may live in module
// caches (materials.js, textures*.js, kit.js); dispose() only drops their GPU copies and the
// renderer's listeners, so a cached object is simply uploaded again by the next engine.

/** every texture referenced by a material, including shader uniforms */
export function texturesOf(material) {
  const out = new Set()
  const take = (v) => { if (v?.isTexture) out.add(v) }
  Object.values(material).forEach(take)
  for (const u of Object.values(material.uniforms || {})) take(u?.value)
  return out
}

/** Dispose all geometries, materials, textures, skeletons and shadow maps under `root` */
export function releaseTree(root) {
  const seen = new Set()
  const once = (o) => {
    if (!o || seen.has(o)) return
    seen.add(o)
    o.dispose?.()
  }
  root.traverse((o) => {
    once(o.geometry)
    once(o.skeleton)
    if (o.isInstancedMesh || o.isBatchedMesh) once(o)
    once(o.shadow)
    for (const m of o.material ? [].concat(o.material) : []) {
      if (seen.has(m)) continue
      texturesOf(m).forEach(once)
      once(m)
    }
    for (const m of [o.customDepthMaterial, o.customDistanceMaterial]) once(m)
  })
  return seen.size
}
