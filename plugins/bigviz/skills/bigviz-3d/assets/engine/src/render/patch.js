// Stack several shader patches on one material. Material.onBeforeCompile holds a single
// function, so two features that both patch (world-mapped surface + snow cover) would
// otherwise overwrite each other.

const patches = new WeakMap()

/**
 * @param {import('three').Material} m
 * @param {string} key program cache key part; patching twice with the same key is a no-op
 * @param {(shader: object, renderer: object) => void} fn
 */
export function patchShader(m, key, fn) {
  let list = patches.get(m)
  if (!list) {
    list = []
    // keep a patch that was assigned directly before the first patchShader() call
    if (Object.hasOwn(m, 'onBeforeCompile')) list.push({ key: Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : m.onBeforeCompile.toString(), fn: m.onBeforeCompile })
    patches.set(m, list)
    m.onBeforeCompile = (sh, r) => { for (const p of list) p.fn(sh, r) }
    m.customProgramCacheKey = () => list.map((p) => p.key).join('|')
  }
  if (list.some((p) => p.key === key)) return m
  list.push({ key, fn })
  m.needsUpdate = true
  return m
}

/** Material.clone() drops shader patches; this copy keeps them (and shares their uniforms) */
export function cloneMaterial(m) {
  const c = m.clone()
  if (Object.hasOwn(m, 'onBeforeCompile')) {
    c.onBeforeCompile = m.onBeforeCompile
    if (Object.hasOwn(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey
  }
  return c
}
