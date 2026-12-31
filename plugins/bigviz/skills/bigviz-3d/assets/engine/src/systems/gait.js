// Captured walk / idle motion (library/people/motion.json) for the scanned people: joint
// rotations relative to the straight rest pose, blended over the procedural pose. The walk
// cycle advances with distance covered, so feet do not slide at any speed.

import * as THREE from 'three'
import { libraryMotion } from '../render/library.js'
import { damp } from '../core/math.js'

const LEGS = ['legL', 'kneeL', 'footL', 'legR', 'kneeR', 'footR']
const _a = new THREE.Quaternion()
const _b = new THREE.Quaternion()

/** blend `clip` at cycle position u (0..1) into the rig with weight w */
function apply(rig, clip, u, w, only) {
  const f = (u - Math.floor(u)) * clip.frames
  const i = Math.floor(f) % clip.frames
  const j = (i + 1) % clip.frames
  const k = f - Math.floor(f)
  for (const name of only || Object.keys(clip.q)) {
    const bone = rig[name]
    if (!bone) continue
    const q = clip.q[name]
    bone.quaternion.slerp(_a.fromArray(q, i * 4).slerp(_b.fromArray(q, j * 4), k), w)
  }
  rig.hips.position.y += (clip.y[i] + (clip.y[j] - clip.y[i]) * k - rig.hips.position.y) * w
}

/** @param {object} rig scanned rig, @param {object} a agent, @param {string} anim current pose name */
export function applyGait(rig, a, anim, dt, time) {
  const m = libraryMotion()
  if (!m) return
  const g = (rig._gait ||= { walk: 0, idle: 0, carry: 0, u: Math.random(), t: Math.random() * m.idle.duration })
  for (const [k, on] of [['walk', anim === 'walk'], ['idle', anim === 'idle'], ['carry', anim === 'carry' || anim === 'run']]) g[k] += ((on ? 1 : 0) - g[k]) * damp(9, dt)
  if (g.walk > 0.01 || g.carry > 0.01) g.u += (dt * (a.speed || 1.4)) / (m.walk.stride * rig.size)
  if (g.idle > 0.01) apply(rig, m.idle, (time + g.t) / m.idle.duration, g.idle)
  if (g.walk > 0.01) apply(rig, m.walk, g.u, g.walk)
  if (g.carry > 0.01) apply(rig, m.walk, g.u, g.carry, LEGS) // arms keep holding the load
}
