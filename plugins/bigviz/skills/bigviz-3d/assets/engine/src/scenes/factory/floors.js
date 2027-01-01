// Factory pack - buildings that can be entered: control building, utility station, warehouse.

const FLOOR = 0.06
const enter = (indoor) => ({ indoor: { layout: 'hall', crew: 'worker', ...indoor } })

export const buildings = [
  { id: 'office', prefab: 'officeBlock', name: '生产指挥中心', x: -77, y: FLOOR, z: 28.5, info: { role: '2 层', ring: 11 }, ...enter({ uses: ['plantOffice', 'plantControl'], look: { style: 'curtain', tint: 'silver' }, crew: 'office', azimuth: Math.PI * 0.75 }) },
  { id: 'utility', prefab: 'shed', name: '动力站', x: -56, z: 68, solid: true, params: { w: 30, d: 13, h: 7.5, label: '动力站 UTILITY', louvres: true, doors: [{ x: -6, w: 4, h: 4.4 }, { x: 6, w: 4, h: 4.4 }] }, info: { role: '空压、制冷与配电', ring: 16 }, ...enter({ uses: ['utility'], look: { style: 'clad' } }) },
  { id: 'warehouse', prefab: 'shed', name: '原材料库', x: -40, z: -66, solid: true, params: { w: 56, d: 18, h: 9, label: '原材料库 WAREHOUSE', doors: [{ x: -18, w: 5, h: 5 }, { x: 0, w: 5, h: 5 }, { x: 18, w: 5, h: 5 }] }, info: { role: '钢卷与辅料存放', ring: 28 }, ...enter({ uses: ['warehouse'], look: { style: 'clad' } }) }
]

export const indoorDevices = [
  { id: 'util-air', type: 'electricMeter', name: '动力站 空压机电表', attachTo: 'utility.F1.R1', offset: [0, 2.2, 0] },
  { id: 'util-water', type: 'waterMeter', name: '动力站 冷冻水流量', attachTo: 'utility.F1.R2', offset: [0, 1.6, 0] },
  { id: 'util-power', type: 'indoorEnv', name: '动力站 配电室烟感', attachTo: 'utility.F1.R3', offset: [0, 2.6, 0], visual: { prop: 'smoke' } },
  { id: 'store-env', type: 'indoorEnv', name: '原材料库 温湿度', attachTo: 'warehouse.F1.R1', offset: [0, 4.5, 0], visual: { prop: 'temp' } }
]
