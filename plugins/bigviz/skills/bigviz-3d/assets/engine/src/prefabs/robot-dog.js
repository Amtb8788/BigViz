// Inspection robot dog: library/robot-dog.glb (13 joints) with a sensor mast and lamps.
// Params: { tint?: colour of the body shell, payload?: boolean }

import * as THREE from 'three'
import { buildRig, libraryModel } from '../render/library.js'
import { patchShader } from '../render/patch.js'
import { lightMat, glowMat, mat, scanOn } from '../render/materials.js'
import { box, cyl, sphere, group, pivot } from './kit.js'

const LEGS = ['FL', 'FR', 'RL', 'RR']
const mats = new Map()

function shell(tint) {
  if (mats.has(tint)) return mats.get(tint)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 })
  m.name = 'robot.dog'
  const uTint = { value: new THREE.Color(tint) }
  // the shell is the only light part of the vertex colours: tint that, leave joints dark
  patchShader(m, 'dog', (sh) => {
    sh.uniforms.uTint = uTint
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uTint, smoothstep(0.28, 0.34, vColor.g));')
  })
  mats.set(tint, m)
  return m
}

/** plain stand-in when the library is missing: same joints, boxes instead of the scan */
function plainRig() {
  const bones = { body: pivot('body', 0, 0.445, 0, box(0.2, 0.13, 0.52, mat('paint.grey'), {})) }
  for (const n of LEGS) {
    const x = n[1] === 'L' ? 1 : -1, z = n[0] === 'F' ? 1 : -1
    bones[`calf${n}`] = pivot(`calf${n}`, 0, -0.213, 0, box(0.03, 0.21, 0.03, mat('rubber'), { y: -0.105 }))
    bones[`thigh${n}`] = pivot(`thigh${n}`, x * 0.0955, 0, 0, box(0.04, 0.21, 0.06, mat('paint.grey'), { y: -0.105 }), bones[`calf${n}`])
    bones[`hip${n}`] = pivot(`hip${n}`, x * 0.0465, 0, z * 0.1934, bones[`thigh${n}`])
    bones.body.add(bones[`hip${n}`])
  }
  return { root: group(bones.body), bones }
}

export function robotDog(p = {}) {
  const { root, bones } = scanOn() && libraryModel('robot-dog') ? buildRig('robot-dog', shell(p.tint || '#c9ccd0')) : plainRig()
  root.name = 'robotDog'
  const lamp = lightMat('#dff1ff', 4, 'vehicle')
  bones.body.add(box(0.05, 0.012, 0.01, lamp, { y: 0.018, z: 0.333, cast: false }))
  let head = null
  if (p.payload !== false) {
    // pan-tilt camera on a short mast, status light on the back
    head = pivot('head', 0, 0.2, 0, box(0.09, 0.075, 0.085, mat('paint.dark'), { round: 0.012 }), cyl(0.024, 0.024, 0.02, mat('glass.dark'), { axis: 'z', x: 0.02, z: 0.048 }), cyl(0.013, 0.013, 0.02, glowMat('#7fd0ff', 1.4), { axis: 'z', x: -0.025, z: 0.045 }))
    bones.body.add(group(box(0.13, 0.03, 0.17, mat('paint.dark'), { y: 0.072 }), cyl(0.022, 0.026, 0.09, mat('steel.dark'), { y: 0.125 }), head).translateZ(0.05))
    bones.body.add(sphere(0.012, glowMat('#37e08b', 2.2), { y: 0.075, z: -0.12 }))
  }
  return { object: root, rig: { root, ...bones, head } }
}
