// Scanned ground / wall surfaces, mapped in world metres instead of mesh UVs: a paving stone is
// the same size on every mesh and neighbouring slabs line up. Repetition is broken up by a
// second, rotated sample and slow brightness drift. Rain darkens the surface and fills puddles.

import * as THREE from 'three'
import { libraryTexture } from './library.js'
import { patchShader } from './patch.js'

/**
 * metres: real size of one tile, mean: average sRGB of the colour map, tone: colour to aim for,
 * sat: how much of the scan's own hue to keep, mix: break up tiling (off for regular patterns)
 */
export const SURFACES = {
  asphalt: { metres: 5, mean: [90, 90, 85], tone: '#55565a', sat: 0.3, mix: 0.7, rough: 1, normal: 0.8 },
  paving: { metres: 2.4, mean: [127, 108, 86], tone: '#8d8880', sat: 0.3, mix: 0, rough: 0.95, normal: 0.8 },
  pavement: { metres: 3, mean: [134, 123, 111], tone: '#97938b', sat: 0.5, mix: 0, rough: 1, normal: 0.9 },
  concrete: { metres: 4, mean: [141, 134, 112], tone: '#9b9993', sat: 0.3, mix: 0.25, rough: 1, normal: 0.8 },
  slab: { metres: 4, mean: [86, 86, 84], tone: '#8b8a86', sat: 0.4, mix: 0.6, rough: 1, normal: 0.7 },
  soil: { metres: 3.2, mean: [115, 91, 62], tone: '#7d6549', sat: 0.8, mix: 0.6, rough: 1, normal: 1 },
  grass: { metres: 2.6, mean: [151, 131, 89], tone: '#5f7338', sat: 0.55, mix: 0.6, rough: 1, normal: 1 },
  gravel: { metres: 2, mean: [170, 166, 155], tone: '#8f8b84', sat: 0.6, mix: 0.4, rough: 1, normal: 1 },
  granite: { metres: 2.4, mean: [78, 78, 78], tone: '#7f8185', sat: 0.3, mix: 0, rough: 0.7, normal: 0.6 },
  plaster: { metres: 5, mean: [140, 134, 117], tone: '#b9b5ad', sat: 0.15, mix: 0.5, rough: 1, normal: 0.6 },
  rock: { metres: 5, mean: [131, 105, 80], tone: '#84786a', sat: 0.45, mix: 0.4, rough: 1, normal: 1.2 },
  epoxy: { metres: 7, mean: [52, 48, 45], tone: '#767d80', sat: 0.2, mix: 0.6, rough: 0.55, normal: 0.25 },
  corrugated: { metres: 2, mean: [89, 88, 81], tone: '#9aa1a6', sat: 0.15, mix: 0, rough: 0.8, normal: 1 },
  plate: { metres: 1.6, mean: [61, 50, 28], tone: '#6c6f72', sat: 0.1, mix: 0, rough: 0.8, normal: 1 }
}

/** 0 dry .. 1 soaked, driven by WeatherSystem */
export const wetUniform = { value: 0 }

const VERT_DECL = '#include <common>\nvarying vec3 vSurfP;'
const VERT = `#include <project_vertex>
  vec4 surfP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    surfP = instanceMatrix * surfP;
  #endif
  vSurfP = (modelMatrix * surfP).xyz;`

const FRAG_DECL = `#include <common>
varying vec3 vSurfP;
uniform float uMetres, uMix, uSat, uWet;
uniform vec3 uMean;
float surfHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float surfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(surfHash(i), surfHash(i + vec2(1.0, 0.0)), f.x), mix(surfHash(i + vec2(0.0, 1.0)), surfHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec2 surfUv, surfDx, surfDy, surfUv2; vec3 surfT, surfB; float surfK, surfPuddle;
const mat2 SURF_ROT = mat2(0.78, 0.62, -0.62, 0.78);
vec4 surfTex(sampler2D t) {
  vec4 a = textureGrad(t, surfUv, surfDx, surfDy);
  if (surfK < 0.01) return a;
  return mix(a, textureGrad(t, surfUv2, SURF_ROT * surfDx * 0.63, SURF_ROT * surfDy * 0.63), surfK);
}`

const FRAG_MAP = `{
  vec3 p = vSurfP / uMetres, dx = dFdx(p), dy = dFdy(p);
  vec3 n = abs(inverseTransformDirection(normalize(vNormal), viewMatrix));
  if (n.y > 0.5) { surfUv = p.xz; surfDx = dx.xz; surfDy = dy.xz; surfT = vec3(1.0, 0.0, 0.0); surfB = vec3(0.0, 0.0, 1.0); }
  else if (n.x > n.z) { surfUv = p.zy; surfDx = dx.zy; surfDy = dy.zy; surfT = vec3(0.0, 0.0, 1.0); surfB = vec3(0.0, 1.0, 0.0); }
  else { surfUv = p.xy; surfDx = dx.xy; surfDy = dy.xy; surfT = vec3(1.0, 0.0, 0.0); surfB = vec3(0.0, 1.0, 0.0); }
  surfUv2 = SURF_ROT * surfUv * 0.63 + 0.37;
  float drift = surfNoise(surfUv * 0.45) * 0.6 + surfNoise(surfUv * 1.7 + 9.0) * 0.4;
  surfK = uMix * smoothstep(0.3, 0.7, drift);
  vec3 c = surfTex(map).rgb;
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSat) / uMean;
  c *= 0.86 + 0.28 * surfNoise(vSurfP.xz * 0.05 + vSurfP.y * 0.05 + 3.0);
  surfPuddle = uWet * smoothstep(0.52, 0.68, surfNoise(vSurfP.xz * 0.22 + 40.0) * 0.7 + drift * 0.3) * step(0.9, n.y);
  c *= 1.0 - uWet * 0.35 - surfPuddle * 0.2;
  diffuseColor.rgb *= c;
}`

const FRAG_ROUGH = `float roughnessFactor = roughness * surfTex(roughnessMap).g;
roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.42), uWet);
roughnessFactor = mix(roughnessFactor, 0.04, surfPuddle);`

const FRAG_NORMAL = `{
  vec3 mapN = surfTex(normalMap).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale * (1.0 - surfPuddle);
  normal = normalize(mat3(viewMatrix) * surfT * mapN.x + mat3(viewMatrix) * surfB * mapN.y + normal * mapN.z);
}`

/** @returns {THREE.MeshStandardMaterial|null} null when the library has no such surface */
export function worldSurface(name, tint = '#ffffff') {
  const s = SURFACES[name]
  if (!s) return null
  const file = (part) => `textures/${name}/${part}.webp`
  const arm = libraryTexture(file('arm'), { blank: [255, 255, 0] })
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tint).multiply(new THREE.Color(s.tone)), map: libraryTexture(file('color'), { srgb: true, blank: s.mean }),
    normalMap: libraryTexture(file('normal'), { blank: [128, 128, 255] }), roughnessMap: arm, aoMap: arm, roughness: s.rough, metalness: 0, aoMapIntensity: 0.8
  })
  m.normalScale.setScalar(s.normal)
  m.name = `surface.${name}`
  m.userData.worldSurface = true
  const mean = new THREE.Color().setRGB(...s.mean.map((v) => v / 255), THREE.SRGBColorSpace)
  const luma = mean.r * 0.2126 + mean.g * 0.7152 + mean.b * 0.0722
  // white-balance the scan so its average lands on `tone`
  const white = new THREE.Vector3(mean.r, mean.g, mean.b).multiplyScalar(s.sat).addScalar(luma * (1 - s.sat))
  patchShader(m, 'surface', (sh) => {
    Object.assign(sh.uniforms, { uMetres: { value: s.metres }, uMix: { value: s.mix }, uSat: { value: s.sat }, uMean: { value: white }, uWet: wetUniform })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_DECL).replace('#include <project_vertex>', VERT)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_DECL)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )', 'surfTex(aoMap)'))
  })
  return m
}
