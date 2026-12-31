// Minimal GLB writer for skinned, two-LOD meshes (quantised normals / uvs / weights).

const ARR = 34962, IDX = 34963
const FLOAT = 5126, U8 = 5121, I8 = 5120, U16 = 5123, U32 = 5125

class Bin {
  constructor() { this.parts = []; this.size = 0; this.views = []; this.accessors = [] }
  add(typed, { type, componentType, count, target, normalized, min, max }) {
    const pad = (4 - (this.size % 4)) % 4
    if (pad) { this.parts.push(Buffer.alloc(pad)); this.size += pad }
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)
    const stride = target === ARR ? typed.byteLength / count : undefined
    this.views.push({ buffer: 0, byteOffset: this.size, byteLength: buf.length, ...(target ? { target } : {}), ...(stride ? { byteStride: stride } : {}) })
    this.parts.push(buf)
    this.size += buf.length
    this.accessors.push({ bufferView: this.views.length - 1, componentType, count, type, ...(normalized ? { normalized } : {}), ...(min ? { min, max } : {}) })
    return this.accessors.length - 1
  }
}

const q = (v, k) => Math.max(-k, Math.min(k, Math.round(v * k)))

function primitive(bin, m) {
  const n = m.position.length / 3
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
  for (let i = 0; i < m.position.length; i++) { const a = i % 3; min[a] = Math.min(min[a], m.position[i]); max[a] = Math.max(max[a], m.position[i]) }
  const nor = new Int8Array(n * 4)
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) nor[i * 4 + a] = q(m.normal[i * 3 + a], 127)
  const attributes = {
    POSITION: bin.add(new Float32Array(m.position), { type: 'VEC3', componentType: FLOAT, count: n, target: ARR, min, max }),
    NORMAL: bin.add(nor, { type: 'VEC3', componentType: I8, count: n, target: ARR, normalized: true }),
    JOINTS_0: bin.add(new Uint8Array(m.joints), { type: 'VEC4', componentType: U8, count: n, target: ARR }),
    WEIGHTS_0: bin.add(new Uint8Array(m.weights), { type: 'VEC4', componentType: U8, count: n, target: ARR, normalized: true })
  }
  if (m.uv) attributes.TEXCOORD_0 = bin.add(Uint16Array.from(m.uv, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)), { type: 'VEC2', componentType: U16, count: n, target: ARR, normalized: true })
  if (m.color) attributes.COLOR_0 = bin.add(Uint8Array.from(m.color, (v) => Math.round(v * 255)), { type: 'VEC4', componentType: U8, count: n, target: ARR, normalized: true })
  const big = n > 65535
  const indices = bin.add(big ? new Uint32Array(m.index) : new Uint16Array(m.index), { type: 'SCALAR', componentType: big ? U32 : U16, count: m.index.length, target: IDX })
  return { attributes, indices, material: 0 }
}

/**
 * @param {{ name: string, bones: { name: string, parent: string|null, world: number[] }[], lods: object[] }} o
 *   bones: bind pose has no rotation, `world` is the joint position in metres
 */
export function writeGlb({ name, bones, lods, material = {}, extras }) {
  const bin = new Bin()
  const at = new Map(bones.map((b, i) => [b.name, i]))
  const nodes = bones.map((b) => {
    const p = b.parent ? bones[at.get(b.parent)].world : [0, 0, 0]
    const children = bones.flatMap((c, i) => (c.parent === b.name ? [i] : []))
    return { name: b.name, translation: b.world.map((v, a) => +(v - p[a]).toFixed(5)), ...(children.length ? { children } : {}) }
  })
  const ibm = new Float32Array(bones.length * 16)
  bones.forEach((b, i) => { ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.world[0], -b.world[1], -b.world[2], 1], i * 16) })
  const meshes = lods.map((m, i) => ({ name: `lod${i}`, primitives: [primitive(bin, m)] }))
  const skin = { joints: bones.map((_, i) => i), skeleton: 0, inverseBindMatrices: bin.add(ibm, { type: 'MAT4', componentType: FLOAT, count: bones.length }) }
  lods.forEach((_, i) => nodes.push({ name: `lod${i}`, mesh: i, skin: 0 }))
  const roots = bones.flatMap((b, i) => (b.parent ? [] : [i])).concat(lods.map((_, i) => bones.length + i))
  nodes.push({ name, children: roots, ...(extras ? { extras } : {}) })
  const json = {
    asset: { version: '2.0', generator: 'BigViz library tools' },
    extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes, meshes, skins: [skin],
    materials: [{ name, pbrMetallicRoughness: { metallicFactor: material.metalness ?? 0, roughnessFactor: material.roughness ?? 0.8 } }],
    accessors: bin.accessors, bufferViews: bin.views, buffers: [{ byteLength: bin.size }]
  }
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)])
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20)
  const b = pad(Buffer.concat(bin.parts), 0)
  const head = Buffer.alloc(12)
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8)
  const chunk = (d, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(d.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, d]) }
  return Buffer.concat([head, chunk(j, 0x4e4f534a), chunk(b, 0x004e4942)])
}
