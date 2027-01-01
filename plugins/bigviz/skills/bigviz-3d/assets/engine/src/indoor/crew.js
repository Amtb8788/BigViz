// People on an opened floor: they sit at desks, talk, work at benches; a few walk the
// corridors. Drawn from the seats the furniture offers, same figures as outdoors.

import { human } from '../prefabs/people.js'
import { animateHuman } from '../systems/animate-people.js'
import { createRng } from '../core/rng.js'
import { cloneMaterial } from '../render/patch.js'
import { litIndoors } from './mats.js'
import { walkway } from './plan.js'

const MAX = 26
const DRY = { wet: false, wind: 0, night: 0 }
/** outdoor people keep their material; indoors a copy glows along with the room */
const lit = new Map()
function indoorCopy(m) {
  if (!lit.has(m)) lit.set(m, litIndoors(cloneMaterial(m)))
  return lit.get(m)
}

/** let go of the renderer; the materials themselves serve the next scene */
export const releaseFigures = () => lit.forEach((m) => m.dispose())

/** someone dressed for indoors */
export function figure({ worker, seed }) {
  const { object, rig } = human(worker ? { role: 'worker', seed } : { civilian: true, seed })
  object.traverse((m) => { if (m.isMesh) m.material = indoorCopy(m.material) })
  return { object, rig }
}

export class Crew {
  /** @param {import('three').Object3D} parent @param {object[]} seats @param {object} plan @param {{ seed: number, worker?: boolean }} o */
  constructor(parent, seats, plan, { seed, worker = false }) {
    this.list = []
    const rng = createRng(seed * 97 + 5)
    const taken = seats.filter((s) => rng.chance(s.chance))
    // spread the limited number of people over the whole floor instead of filling the first room
    for (let i = taken.length - 1; i > 0; i--) { const j = rng.int(0, i); [taken[i], taken[j]] = [taken[j], taken[i]] }
    const way = walkway(plan)
    const walkers = way ? 3 : 0
    taken.slice(0, MAX - walkers).forEach((s, i) => this._add(parent, s, { seed: seed + i, worker, anim: s.anim, speed: 0 }))
    for (let i = 0; i < walkers; i++) this._add(parent, { x: way[0][0], y: 0, z: way[0][1], yaw: 0 }, { seed: seed + 40 + i, worker, anim: 'walk', speed: rng.range(1, 1.35), way, at: i / walkers })
  }

  _add(parent, s, o) {
    const { object, rig } = figure(o)
    object.position.set(s.x, s.y + 0.02, s.z)
    object.rotation.y = s.yaw
    parent.add(object)
    const agent = { anim: o.anim, speed: o.speed, tool: o.anim === 'talk' ? null : undefined }
    const p = { object, rig, agent, room: s.room, way: o.way, len: o.way ? length(o.way) : 0, d: 0 }
    p.d = p.len * (o.at || 0)
    rig.phase = (o.seed * 1.7) % 9
    this.list.push(p)
    // settle into the pose at once instead of standing up from it
    animateHuman(p, 5, 0, DRY)
  }

  /** people in a room, all rooms without a key */
  count(room) {
    return room ? this.list.filter((p) => p.room === room).length : this.list.length
  }

  update(dt, time) {
    for (const p of this.list) {
      if (p.way) walk(p, dt)
      animateHuman(p, dt, time, DRY)
    }
  }

  dispose() {
    for (const p of this.list) {
      p.object.removeFromParent()
      p.object.traverse((o) => o.skeleton?.dispose())
    }
    this.list = []
  }
}

const length = (way) => way.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - way[i][0], q[1] - way[i][1]), 0)

/** advance along the closed way and turn into its direction */
function walk(p, dt) {
  p.d = (p.d + p.agent.speed * dt) % p.len
  let d = p.d
  for (let i = 1; i < p.way.length; i++) {
    const [ax, az] = p.way[i - 1], [bx, bz] = p.way[i]
    const L = Math.hypot(bx - ax, bz - az)
    if (d > L) { d -= L; continue }
    p.object.position.set(ax + ((bx - ax) * d) / L, p.object.position.y, az + ((bz - az) * d) / L)
    const yaw = Math.atan2(bx - ax, bz - az)
    const turn = Math.atan2(Math.sin(yaw - p.object.rotation.y), Math.cos(yaw - p.object.rotation.y))
    p.object.rotation.y += turn * Math.min(1, dt * 6)
    return
  }
}
