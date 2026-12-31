// Scanned people (public/library/people) on the same joints as people-real.js, so agents,
// tools and poses work unchanged. Five base figures become a crowd by re-colouring parts of
// the atlas in the shader: helmet, reflective vest, overalls and suits.

import * as THREE from 'three'
import { buildRig, libraryModel, libraryTexture } from '../render/library.js'
import { patchShader } from '../render/patch.js'
import { scanOn } from '../render/materials.js'

const HELMET = { worker: '#f2b81e', rigger: '#d2301f', welder: '#f2b81e', flagman: '#d2301f', safety: '#d2301f', foreman: '#f7f7f4', visitor: '#2f66b8' }
const VEST = { worker: '#ff6a13', rigger: '#ff6a13', welder: '#ff6a13', flagman: '#c8ee1a', safety: '#c8ee1a', foreman: '#c8ee1a', visitor: '#c8ee1a' }
/** overalls / jeans: replaces the blue of the scan */
const OVERALL = ['#2b4a86', '#39414d', '#4d5a6b', '#6a5b45', '#27343f', '#54606a']
/** suit cloth: multiplies near-black fabric, 1 = as scanned */
const SUIT = ['#1b1c1f', '#26334a', '#4a4d52', '#5b5044', '#2f3f3a', '#6d7076', '#3b2f3a']

const mats = new Map()

const FRAG = `#include <map_fragment>
{ // atlas cells: see tools/library/people.mjs
  vec2 a = vMapUv;
  vec3 c = diffuseColor.rgb;
  if (a.x < 0.5) {
    float blue = smoothstep(0.02, 0.12, (c.b - max(c.r, c.g * 0.92)) / (c.b + 0.02));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(c, uCloth * (0.45 + l * 7.0), blue * uClothK.x);
    float dark = (1.0 - smoothstep(0.03, 0.09, l)) * (1.0 - smoothstep(0.01, 0.05, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))));
    c = mix(c, uCloth * (0.35 + l * 26.0), dark * uClothK.y);
  } else if (a.y > 0.75 && a.x < 0.75) {
    c = mix(c, c * uHelmet, uClothK.z);
  } else if (a.x > 0.875 && a.y > 0.25 && a.y < 0.625) {
    float cloth = smoothstep(0.72, 0.86, c.r);
    c = mix(c * 1.25, uVest, cloth);
    totalEmissive += uVest * cloth * 0.05;
  }
  diffuseColor.rgb = c;
}`

function material(id, { helmet, vest, cloth, blue = 0, suit = 0 }) {
  const key = [id, helmet, vest, cloth, blue, suit].join()
  if (mats.has(key)) return mats.get(key)
  const m = new THREE.MeshStandardMaterial({
    map: libraryTexture(`people/${id}.webp`, { srgb: true, wrap: false, flipY: false, blank: [150, 140, 130] }),
    normalMap: libraryTexture(`people/${id}-n.webp`, { wrap: false, flipY: false, blank: [128, 128, 255] }),
    roughness: 0.8, metalness: 0, alphaTest: 0.5, envMapIntensity: 0.8
  })
  m.name = `people.${id}`
  const u = {
    uHelmet: { value: new THREE.Color(helmet || '#ffffff') }, uVest: { value: new THREE.Color(vest || '#ffffff') },
    uCloth: { value: new THREE.Color(cloth || '#ffffff') }, uClothK: { value: new THREE.Vector3(blue, suit, helmet ? 1 : 0) }
  }
  patchShader(m, 'people', (sh) => {
    Object.assign(sh.uniforms, u)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHelmet, uVest, uCloth, uClothK;\nvec3 totalEmissive = vec3(0.0);')
      .replace('#include <map_fragment>', FRAG)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += totalEmissive;')
  })
  mats.set(key, m)
  return m
}

let serial = 0
const pick = (list, n) => list[Math.abs(n) % list.length]

/** which figure and colours stand for these prefab params */
function casting(p) {
  const n = p.seed ?? serial++
  const role = p.role || 'worker'
  if (role === 'guard') return { id: 'guard' }
  if (p.civilian) return { id: p.figure || (n % 2 ? 'office-f' : 'office-m'), cloth: p.shirt || pick(SUIT, (n >> 1) + (n % 2) * 3), suit: 0.9 }
  // the avatar with the face shield is the welder; everyone else wears a plain helmet
  const id = p.figure || (role === 'welder' ? 'worker-a' : 'worker-b')
  return { id, helmet: HELMET[role] || HELMET.worker, vest: VEST[role] || VEST.worker, cloth: p.pants || pick(OVERALL, n), blue: id === 'worker-b' ? 1 : 0.6 }
}

/** scanned person, or null when the library has no such figure (the procedural one is used) */
export function scanHuman(p) {
  if (!scanOn()) return null
  const c = casting(p)
  if (!libraryModel(c.id)) return null
  const { root, bones, meshes } = buildRig(c.id, material(c.id, c))
  root.name = p.civilian ? 'civilian' : `worker.${p.role || 'worker'}`
  const size = p.child ? 0.68 : 0.97 + (((p.seed ?? serial) * 37) % 7) / 100
  root.scale.setScalar(size)
  // segment lengths for the squat / kneel solver in animate-people.js
  const len = (b) => Math.abs(b.position.y)
  const leg = { hip: len(bones.legL), thigh: len(bones.kneeL), shin: len(bones.footL), scale: 0.88 }
  leg.ankle = leg.hip - leg.thigh - leg.shin
  return { root, bones, mesh: meshes[0], leg, size }
}
