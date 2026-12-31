// Quadruped gait: diagonal trot solved per leg with two-link IK, plus stand / inspect / sit.
// Agent anims: walk, idle, inspect (nose up, looks around), sit (parked on its belly).

import { damp } from '../core/math.js'

const L = 0.213
const FOOT = 0.022
const LEGS = [['FL', 0], ['FR', 0.5], ['RL', 0.5], ['RR', 0]]
const STANCE = 0.55
const POSE = {
  walk: { h: 0.3, pitch: 0 }, idle: { h: 0.32, pitch: 0 }, inspect: { h: 0.31, pitch: -0.2 }, sit: { h: 0.12, pitch: 0 }
}

/** hip and knee angles that put the foot `z` ahead of and `h` below the hip joint */
export function legIK(z, h) {
  const d = Math.min(2 * L - 1e-3, Math.hypot(z, h))
  const half = Math.acos(d / (2 * L))
  return { thigh: Math.atan2(-z, h) + half, calf: -2 * half }
}

export function animateDog(e, dt, time) {
  const a = e.agent
  const r = e.rig
  const anim = POSE[a.anim] ? a.anim : a.anim === 'run' ? 'walk' : 'idle'
  const s = (r._dog ||= { u: 0, gait: 0, h: 0.32, pitch: 0, seed: Math.random() * 20 })
  const k = damp(6, dt)
  s.gait += ((anim === 'walk' ? 1 : 0) - s.gait) * k
  s.h += (POSE[anim].h - s.h) * k
  s.pitch += (POSE[anim].pitch - s.pitch) * k
  const speed = a.speed || 1
  const stride = Math.min(0.24, 0.1 + speed * 0.1) // foot travel while on the ground
  if (s.gait > 0.01) s.u += (dt * speed * STANCE) / stride
  const bob = Math.abs(Math.sin(s.u * Math.PI * 2)) * 0.008 * s.gait
  const breathe = Math.sin(time * 1.6 + s.seed) * 0.003 * (1 - s.gait)
  r.body.position.y = s.h + FOOT + bob + breathe
  r.body.rotation.x = s.pitch
  r.body.rotation.z = Math.sin(s.u * Math.PI * 2) * 0.012 * s.gait
  for (const [n, off] of LEGS) {
    const u = (s.u + off) % 1
    const fore = n[0] === 'F' ? 1 : -1
    let z, lift
    if (u < STANCE) { z = stride * (0.5 - u / STANCE); lift = 0 } else {
      const w = (u - STANCE) / (1 - STANCE)
      z = stride * (-0.5 + w * w * (3 - 2 * w)); lift = Math.sin(w * Math.PI) * 0.07
    }
    // body pitch raises or lowers the hips; the legs make up for it so feet stay down
    const hip = -fore * 0.1934 * Math.sin(s.pitch)
    const { thigh, calf } = legIK(z * s.gait, s.h + hip + bob + breathe - lift * s.gait)
    r[`thigh${n}`].rotation.x = thigh - s.pitch
    r[`calf${n}`].rotation.x = calf
    r[`hip${n}`].rotation.z = (n[1] === 'L' ? 1 : -1) * (anim === 'sit' ? 0.12 : 0.02)
  }
  if (r.head) {
    r.head.rotation.y = Math.sin(time * (anim === 'inspect' ? 0.9 : 0.35) + s.seed) * (anim === 'inspect' ? 1.1 : 0.4)
    r.head.rotation.x = anim === 'inspect' ? -0.25 + Math.sin(time * 0.6) * 0.15 : 0
  }
}
