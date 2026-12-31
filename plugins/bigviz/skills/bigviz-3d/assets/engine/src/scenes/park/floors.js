// Park pack - what is on every floor of the buildings, and the devices that watch them.

import { BLD } from './layout.js'

/** tower: special floors by number (1-based, negative from the top), the rest by `rest` in turn */
const tower = (special, rest = ['office']) => (i, n) => special[i + 1] || special[i - n] || rest[i % rest.length]

const APART = { layout: 'bar', uses: ['service', 'flats'] }
const INDOOR = {
  A1: { uses: tower({ 1: 'lobby', 2: 'expo', 3: 'meeting', 4: 'welfare', 12: 'data', '-1': 'executive', '-2': 'meeting' }, ['office', 'office', 'studio']), titles: { 24: '总裁办公与董事会' } },
  T2: { uses: tower({ 1: 'lobby', 2: 'expo', 3: 'dining', 10: 'data', '-1': 'executive' }, ['studio', 'office']) },
  T3: { uses: tower({ 1: 'lobby', 2: 'meeting', '-1': 'executive' }) },
  T4: { uses: tower({ 1: 'lobby', 2: 'expo', 3: 'meeting', 4: 'dining', 5: 'welfare', 15: 'data', '-1': 'executive', '-2': 'meeting' }, ['office', 'office', 'studio']) },
  T5: { uses: tower({ 1: 'lobby', 2: 'welfare', '-1': 'executive' }, ['office', 'studio']) },
  T6: { uses: tower({ 1: 'lobby', 2: 'welfare', 8: 'meeting' }, ['studio', 'office']) },
  RW: { layout: 'bar', uses: ['lobby', 'lab', 'proto', 'lab', 'office'], look: { style: 'ribbon' } },
  RE: { layout: 'bar', uses: ['lobby', 'proto', 'lab', 'lab', 'office'], look: { style: 'ribbon' } },
  CT: { layout: 'hall', uses: ['dining', 'dining2'], look: { style: 'pavilion' } },
  AP1: APART, AP2: APART, AP3: APART
}

/** @param {string} key building @param {{ tint?: string, wall?: string }} look its facade */
export function indoorOf(key, look = {}) {
  const at = INDOOR[key]
  const style = BLD[key].kind === 'apartment' ? 'punched' : 'curtain'
  return { layout: 'tower', ...at, look: { style, tint: look.tint, wall: look.wall, ...at.look } }
}

const inside = (key, floor, room, type, name, y, visual) => ({ id: `${key}-${floor}f-${room}-${type}`.toLowerCase(), type, name: `${BLD[key].name} ${floor}F ${name}`, attachTo: `bld-${key}.F${floor}.${room}`, offset: [0, y, 0], ...(visual ? { visual: { prop: visual } } : null) })

/** devices the whole site watches; an opened demo floor shows its other devices as well */
export const indoorDevices = [
  inside('A1', 1, 'S1', 'accessGate', '大堂闸机', 1.6),
  inside('A1', 1, 'N1', 'electricMeter', '消控室配电', 1.8),
  inside('A1', 12, 'S1', 'indoorEnv', '机房温湿度', 2.4, 'temp'),
  inside('A1', 12, 'N2', 'electricMeter', 'UPS 配电', 1.8),
  inside('A1', 24, 'S2', 'indoorEnv', '大会议室环境', 2.4, 'co2'),
  inside('T4', 15, 'S1', 'indoorEnv', '机房温湿度', 2.4, 'temp'),
  inside('T4', 4, 'N1', 'indoorEnv', '后厨烟感', 2.6, 'smoke'),
  inside('T2', 10, 'S1', 'indoorEnv', '机房温湿度', 2.4, 'temp'),
  inside('RW', 2, 'S2', 'indoorEnv', '洁净实验室', 2.4, 'temp'),
  inside('RE', 3, 'S1', 'indoorEnv', '理化实验室', 2.4, 'co2'),
  inside('CT', 1, 'R1', 'indoorEnv', '后厨烟感', 2.6, 'smoke'),
  inside('CT', 1, 'R1', 'waterMeter', '后厨水表', 1)
]
