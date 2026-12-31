// Park pack - cars that pass the plate-recognition gates and use the garage ramps, the
// driverless shuttle on the U-shaped park road, and the glue that lifts the barrier arms and
// tilts cars on the ramps.

import { approach } from '../../core/math.js'
import { GATES, GATE, RAMPS, RAMP } from './layout.js'
import { rampDepth, rampPitch } from './gates.js'

const side = { se: { off: 'offSE', gate: 'gSE', id: 'gate-se' }, sw: { off: 'offSW', gate: 'gSW', id: 'gate-sw' } }

/** exit lane at the bottom of a ramp, facing up */
function upLane(r) {
  const ux = -r.dir[0], uz = -r.dir[1]
  const s = RAMP.roof - 2
  return { x: r.x + r.dir[0] * s - uz * 1.4, z: r.z + r.dir[1] * s + ux * 1.4, y: -RAMP.D, yaw: Math.atan2(ux, uz) }
}

const pass = (g, label) => [{ do: 'drive', to: g.gate, label }, { do: 'set', agent: { pass: g.id } }, { do: 'wait', t: 1.8, label: '车牌识别' }]
/** appear at `p` once no other car is within 8 m; counted as present at once (same tick, next car) */
const rampOut = (p) => (c, e) => {
  if (c.vehicles.some((v) => v !== e && Math.hypot(v.agent.x - p.x, v.agent.z - p.z) < 8)) return false
  Object.assign(e.agent, { ...p, hidden: false })
  if (!c.vehicles.includes(e)) c.vehicles.push(e)
  return true
}
const visit = (from, r, to, [a, b]) => [
  { do: 'hide' }, { do: 'wait', t: [a, b], label: '在途' },
  { do: 'roadEnter', at: side[from].off, clear: 10 }, { do: 'show' }, ...pass(side[from], '进入园区'),
  { do: 'drive', to: r.node, speed: 6, label: `前往${r.name}` }, { do: 'hide' },
  { do: 'wait', t: [15, 60], label: '停车中' },
  { do: 'call', fn: rampOut(upLane(r)) }, { do: 'show' }, ...pass(side[to], '驶离园区'),
  { do: 'drive', to: side[to].off, stop: false, speed: 6, label: '离开' }
]

const COLORS = ['#e9ebea', '#20242a', '#8b9095', '#8c1f1c', '#23405f', '#f2f3f1', '#3a3f45', '#5c6b58', '#c9ccce']
const cars = COLORS.map((color, i) => {
  const from = i % 2 ? 'sw' : 'se'
  const r = RAMPS[i % 3]
  const to = i % 4 < 2 ? from : from === 'se' ? 'sw' : 'se'
  return {
    id: `car-${i}`, prefab: 'car', name: `员工车辆 ${i + 1}`, params: { type: i === 6 ? 'van' : 'sedan', color, seed: i }, tags: ['ramp'], info: { role: '员工车辆', ring: 3.4 },
    agent: { maxSpeed: 7, init: { pass: null }, plans: [{ id: 'visit', spawn: { place: [0, 200], hidden: true }, steps: visit(from, r, to, [i * 4, i * 4 + 6]) }] }
  }
})

const shuttle = {
  id: 'shuttle', prefab: 'car', name: '无人接驳车', params: { type: 'van', color: '#f4f6f5', seed: 3 }, info: { role: '园区接驳', desc: '沿园区环路往返，停靠研发楼与公寓区。', ring: 3.6 },
  agent: { maxSpeed: 5, plans: [{ id: 'loop', spawn: { x: 127.9, z: 20, yaw: Math.PI }, steps: [
    { do: 'drive', to: 'cNE', speed: 4.5, label: '环路行驶' }, { do: 'wait', t: 5, label: '公寓站 · 上下客' },
    { do: 'drive', to: 'cNW', speed: 4.5, label: '环路行驶' }, { do: 'wait', t: 5, label: '研发站 · 上下客' },
    { do: 'drive', to: 'gSW', speed: 4.5, label: '环路行驶' }, { do: 'set', agent: { pass: 'gate-sw' } }, { do: 'wait', t: 1.8 },
    { do: 'drive', to: 'offSW', stop: false }, { do: 'hide' }, { do: 'wait', t: 6 },
    { do: 'roadEnter', at: 'offSE', clear: 10 }, { do: 'show' }, { do: 'drive', to: 'gSE' }, { do: 'set', agent: { pass: 'gate-se' } }, { do: 'wait', t: 1.8 }, { do: 'drive', to: 'jE', stop: false }
  ] }] }
}
export const traffic = [...cars, shuttle]

/** one frame of barrier arms + ramp slope; `ends` = ctx entities resolved once by the scene */
export function driveTraffic(ctx, ends, dt) {
  for (const g of ends.gates) {
    const want = { in: 0, out: 0 }
    for (const v of ends.cars) {
      const a = v.agent
      if (a.hidden || a.pass !== g.id) continue
      const inbound = Math.cos(a.yaw) < 0
      const line = g.z + (inbound ? GATE.armIn : GATE.armOut)
      if ((a.z - line) * (inbound ? -1 : 1) > 4.5) { a.pass = null; continue }
      want[inbound ? 'in' : 'out'] = 1
    }
    const r = g.entity.rig
    r.liftIn = approach(r.liftIn, want.in, dt * 0.8)
    r.liftOut = approach(r.liftOut, want.out, dt * 0.8)
    r.armIn.rotation.z = r.liftIn * 1.45
    r.armOut.rotation.z = -r.liftOut * 1.45
  }
  for (const v of ends.cars) {
    const a = v.agent
    let y = 0, pitch = 0
    for (const r of RAMPS) {
      const dx = a.x - r.x, dz = a.z - r.z
      const s = dx * r.dir[0] + dz * r.dir[1]
      if (s <= 0 || s > RAMP.roof + 1 || Math.abs(dx * r.dir[1] + dz * r.dir[0]) > RAMP.w / 2) continue
      y = -rampDepth(s)
      pitch = rampPitch(s) * (Math.sin(a.yaw) * r.dir[0] + Math.cos(a.yaw) * r.dir[1])
    }
    a.y = y
    v.object3d.position.y = y // agents were placed before this hook: no one-frame lag at 16x
    v.object3d.rotation.x = pitch
  }
}

export function bindTraffic(ctx) {
  const list = traffic.map((t) => ctx.world.get(t.id))
  for (const v of list) v.object3d.rotation.order = 'YXZ'
  return { cars: list, gates: GATES.map((g) => ({ ...g, entity: ctx.world.get(g.id) })) }
}
