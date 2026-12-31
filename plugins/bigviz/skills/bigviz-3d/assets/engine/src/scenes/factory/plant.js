// Factory pack - fixed equipment: what stands where in the hall and in the yard.

import {
  HALL, LINE_Z, PRESS, ROBOT_X, DESTACK_X, EXIT_X, COIL_ROWS, COIL_PITCH, COIL_POOL, BLANK_X, UNCOILER, WELD, RACK, SLOTS, slot, AGV_NODES, AGV_LOOP, CHARGERS
} from './layout.js'

const PI = Math.PI
const FLOOR = 0.06
const spread = (n, x0, step, z, ry = 0) => Array.from({ length: n }, (_, i) => [x0 + i * step, z, ry])

// ---------------------------------------------------------------- floor markings
const loop = AGV_LOOP.map((n) => AGV_NODES[n])
export const marks = {
  lines: [
    [loop, 0.75, 0.1, 'y'], [loop, -0.75, 0.1, 'y'],
    [[[-80, 12.9], [52, 12.9]], 0, 0.1, 'g'], [[[-80, 14.1], [52, 14.1]], 0, 0.1, 'g'],
    [[[-8, -17.8], [47, -17.8]], 0, 0.1, 'g'], [[[57.4, -11], [57.4, 11]], 0, 0.12, 'w']
  ],
  boxes: [[55.4, -6, 1.8, 1.8, 'w'], [55.4, 3, 1.8, 1.8, 'w'], [62, 28.6, 2.4, 3, 'y'], [70, 28.6, 2.4, 3, 'y'], [78, 28.6, 2.4, 3, 'y'], [60, -30, 4, 4, 'r'], [68, -30, 6, 4, 'r'], ...CHARGERS.map(([x, z]) => [x, z, 2, 2.4, 'g'])],
  hatch: [[-24, 21.6, 14, 1], [70, 33.6, 22, 1.2]]
}

// ---------------------------------------------------------------- entities with moving parts
const weld = (k, z) => {
  const robots = WELD.stations.flatMap((x) => [[x, WELD.robotDz], [x, -WELD.robotDz]])
  const up = k.toUpperCase()
  return [
    { id: `cell-${k}`, prefab: 'weldCell', name: `焊装 ${up} 线`, z, y: FLOOR, params: { X: weldX, x0: -70, x1: -22, robots }, info: false },
    ...robots.map(([x, dz], i) => ({
      id: `wr-${k}${i + 1}`, prefab: 'robot', name: `R${i + 1}`, x, y: FLOOR, z: z + dz, ry: dz > 0 ? PI : 0, params: { tool: 'torch' },
      info: { role: `焊装 ${up} 线 · 弧焊机器人`, desc: '六轴机器人，按随机焊缝程序施焊；故障时整线停机等待维修。', ring: 2 }
    }))
  ]
}
export const weldX = [WELD.load, ...WELD.stations, WELD.unload]

const stored = SLOTS.map((s) => { const p = slot(s.r, s.i, s.k, s.l); return { id: s.id, prefab: 'palletLoad', name: '成品托盘', x: p.x, y: p.y + FLOOR, z: p.z, ry: PI / 2, params: { seed: s.i + 5 }, info: false } })

export const machines = [
  ...PRESS.map((p) => ({ id: p.id, prefab: 'press', name: `压机 ${p.label}`, x: p.x, y: FLOOR, z: LINE_Z, params: { big: !!p.big, label: p.label }, info: { role: '机械压力机', desc: '串联冲压线，机器人在压机之间传递板件。', ring: 4 } })),
  ...ROBOT_X.map((x, i) => ({ id: `pr-${i}`, prefab: 'robot', name: `搬运机器人 R${i}`, x, y: FLOOR, z: LINE_Z, params: { tool: 'gripper', s: 2.35, riser: 0.7 }, info: { role: i === 0 ? '拆垛上料' : i === 5 ? '线尾下料' : '压机间传递', ring: 2.6 } })),
  { id: 'exit-belt', prefab: 'exitConveyor', name: '线尾检验皮带', x: EXIT_X, y: FLOOR, z: LINE_Z, info: { role: '冲压件外观检验', ring: 4 } },
  ...weld('a', WELD.A), ...weld('b', WELD.B),
  ...COIL_POOL.map((x, i) => ({ id: `coil-pool-${i}`, prefab: 'coil', name: '钢卷', x, y: FLOOR + 0.16, z: COIL_ROWS[1].z, params: { seed: i + 2 }, info: false })),
  { id: 'coil-feed', prefab: 'coil', name: '在用钢卷', x: UNCOILER.x, y: 0.76, z: UNCOILER.z, info: false },
  { id: 'die-old', prefab: 'dieBlock', name: '旧模具', x: 64, y: FLOOR, z: -30, params: { seed: 1 }, info: false },
  { id: 'die-new', prefab: 'dieBlock', name: '待换模具', x: 70, y: FLOOR, z: -30, params: { seed: 2 }, info: false },
  { id: 'fg-stage', prefab: 'palletLoad', name: '成品交接', x: 55.4, y: FLOOR, z: -6, params: { seed: 3 }, info: false },
  { id: 'fg-stage2', prefab: 'palletLoad', name: '成品交接', x: 55.4, y: FLOOR, z: 3, params: { seed: 4 }, info: false },
  ...stored,
  { id: 'andon-press', prefab: 'andon', name: '冲压看板', x: 10, z: -15.6, params: { y: 6.4 }, info: false },
  { id: 'andon-a', prefab: 'andon', name: '焊装 A 看板', x: -46, z: -1.2, params: { y: 6.2 }, info: false },
  { id: 'andon-b', prefab: 'andon', name: '焊装 B 看板', x: -34, z: 1.2, params: { y: 6.2 }, info: false },
  { id: 'office', prefab: 'officeBlock', name: '生产指挥中心', x: -77, y: FLOOR, z: 28.5, info: { role: '生产指挥中心', ring: 11 } },
  { id: 'ct-1', prefab: 'coolingTower', name: '冷却塔 1#', x: -84, z: 70, info: { role: '循环冷却水', ring: 5 } },
  { id: 'ct-2', prefab: 'coolingTower', name: '冷却塔 2#', x: -76, z: 70, info: { role: '循环冷却水', ring: 5 } },
  { id: 'gate-south', prefab: 'gatehouse', name: '南大门', x: 8, z: 72, ry: PI, params: { label: '2# 物流门' }, info: { role: '门卫室', ring: 5 } },
  { id: 'gate-west', prefab: 'gatehouse', name: '西大门', x: -101, z: 8, ry: PI / 2, params: { label: '1# 原料门' }, info: { role: '门卫室', ring: 5 } }
]

// ---------------------------------------------------------------- static props (baked)
const seeds = (list, make) => list.map(make)
const coils = COIL_ROWS.flatMap((r, k) => Array.from({ length: r.n }, (_, i) => {
  const x = r.x0 + i * COIL_PITCH
  return { type: 'coilSaddle', x, y: FLOOR, z: r.z, params: { seed: i + k * 9, empty: COIL_POOL.includes(x) } }
}))
const racks = seeds(RACK.rows, (z, r) => ({
  type: 'palletRack', x: RACK.x, y: FLOOR, z,
  params: { bays: RACK.bays, bay: RACK.bay, lh: RACK.lh, seed: 31 + r, holes: SLOTS.filter((s) => s.r === r).map((s) => [s.i, s.k, s.l]) }
}))

export const props = [
  ...coils, ...racks,
  { type: 'blankingLine', x: BLANK_X, y: FLOOR, z: LINE_Z },
  { type: 'destacker', x: DESTACK_X, y: FLOOR, z: LINE_Z },
  { type: 'flowRack', y: FLOOR, at: spread(5, -8, 3.4, 20.6, PI), params: { lanes: 4, deep: 4 } },
  { type: 'flowRack', y: FLOOR, at: spread(6, -58, 3.4, 20.6, PI), params: { lanes: 4, deep: 4, seed: 9 } },
  { type: 'toteStack', y: FLOOR, at: [...spread(8, -8, 2.1, 26), ...spread(8, -8, 2.1, 28.4), [-73.4, -4.2, 0], [-73.4, 8.8, 0], [-19, -4.4, 0], [-19, 8.6, 0]] },
  { type: 'qcTable', y: FLOOR, at: spread(3, 16, 5.4, 24.6) },
  { type: 'partRack', y: FLOOR, at: [...spread(4, 50, 3, -30.5, PI / 2), [52.2, -23.6, 0], ...spread(5, 60, 3, -21.6, 0), ...spread(5, -60, 3.1, 28), ...spread(5, -60, 3.1, 31.4)] },
  { type: 'dieBlock', y: FLOOR, at: [[78, -32.6, 0], [83, -32.6, 0], [78, -28.6, 0], [83, -28.6, 0]] },
  { type: 'palletLoad', y: FLOOR, at: [[61.2, 28, 0], [62.8, 28, 0], [69.2, 28, 0], [70.8, 28, 0], [77.2, 28, 0], [78.8, 28, 0], [77.2, 30, 0], [78.8, 30, 0], [44, 26, 0], [46, 26, 0], [44, 28.4, 0], [46, 28.4, 0]] },
  { type: 'agvCharger', y: FLOOR, at: CHARGERS.map(([x, z]) => [x, z + 1.5, 0]) },
  { type: 'container', at: [[-88, 58, 0], [-34, 76, 0]], params: { color: '#2f66b3' } },
  // yard
  { type: 'shed', x: -56, z: 68, solid: true, params: { w: 30, d: 13, h: 7.5, label: '动力站 UTILITY', louvres: true, doors: [{ x: -6, w: 4, h: 4.4 }, { x: 6, w: 4, h: 4.4 }] } },
  { type: 'shed', x: -40, z: -66, solid: true, params: { w: 56, d: 18, h: 9, label: '原材料库 WAREHOUSE', doors: [{ x: -18, w: 5, h: 5 }, { x: 0, w: 5, h: 5 }, { x: 18, w: 5, h: 5 }] } },
  { type: 'transformer', at: [[-30, 66, 0], [-25, 66, 0]] },
  { type: 'pipeRack', x: -66, z: 48, params: { L: 24 } }
]

export const hallEntity = { id: 'hall', prefab: 'hall', name: '冲焊联合厂房', params: { marks }, info: false }
export const HALL_BOX = { x: HALL.x1, z: HALL.z1, y: HALL.eave }
