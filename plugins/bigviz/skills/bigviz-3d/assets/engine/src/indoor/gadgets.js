// Demo devices of an opened floor: what a room of its type would have. They exist while the
// floor is open, follow a calm random walk and never raise alarms.

import { ROOMS } from './uses.js'
import { DEVICE_TYPES } from '../twin/devices.js'

const MAX = 14

/** no excursions: alarms belong to the devices the scene declares */
const calm = (type) => Object.fromEntries(Object.entries(DEVICE_TYPES[type].props).filter(([, p]) => p.mock).map(([k, p]) => [k, { mock: { ...p.mock, spike: 0, flip: 0 } }]))

/**
 * @param {string} floorId twin node id of the floor @param {object} plan
 * @param {(id: string) => object[]} on devices already declared for a node
 * @returns {object[]} device specs
 */
export function gadgetsFor(floorId, plan, on) {
  const out = []
  for (const r of [...plan.rooms, plan.corridor].filter(Boolean)) {
    const host = `${floorId}.${r.key}`
    const have = new Set(on(host).map((d) => d.type))
    ROOMS[r.type].dev.forEach(([type, name, y], i) => {
      if (have.has(type)) return
      const side = i % 2 ? 1 : -1
      out.push({ id: `${host}.${type}`, type, name: r.no ? `${name} ${r.no}` : name, attachTo: host, offset: [side * r.w * 0.28, y, i * 0.6 - 0.4], local: true, props: calm(type) })
    })
  }
  return out.slice(0, MAX)
}
