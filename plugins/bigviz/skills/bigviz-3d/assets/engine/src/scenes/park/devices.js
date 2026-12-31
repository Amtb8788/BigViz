// Park pack - digital twin: zones, devices and where they sit.

import { BLD, GATES, RAMPS, LAKE, localSize } from './layout.js'
import { indoorDevices } from './floors.js'

const zone = (id, name, x, z) => ({ id: `zone.${id}`, name, x, z })
const head = [0, 1.95, 0]

export const SCENE_DEVICES = {
  adapter: { type: 'mock', seed: 21, interval: 1, alarmRate: 0.25 },
  prefix: 'park',
  zones: [
    ...GATES.map((g) => zone(g.id, g.name, g.x, g.z)),
    ...RAMPS.map((r) => zone(r.id, r.name, r.x + r.dir[0] * 12, r.z + r.dir[1] * 12)),
    ...Object.entries(BLD).map(([k, b]) => zone(k, b.name, b.x, b.z)),
    zone('lake', '中心湖', LAKE.x, LAKE.z)
  ],
  devices: [
    { id: 'gate-se-ctl', type: 'accessGate', name: '道闸 · 东南门', attachTo: 'zone.gate-se', offset: [0, 4, 0] },
    { id: 'gate-sw-ctl', type: 'accessGate', name: '道闸 · 西南门', attachTo: 'zone.gate-sw', offset: [0, 4, 0] },
    { id: 'cam-se', type: 'camera', name: '车牌相机 · 东南门', attachTo: 'zone.gate-se', offset: [3, 5.4, 4] },
    { id: 'cam-lake', type: 'camera', name: '湖区球机', attachTo: 'zone.lake', offset: [44, 6, 14] },
    { id: 'env-lake', type: 'envSensor', name: '环境监测 · 湖区', attachTo: 'zone.lake', offset: [-44, 4, 14], visual: { prop: 'pm25' } },
    { id: 'env-plaza', type: 'envSensor', name: '环境监测 · 广场', attachTo: 'zone.A1', offset: [24, 4, 20], visual: { prop: 'noise' } },
    { id: 'wm-lake', type: 'waterMeter', name: '喷泉补水表', attachTo: 'zone.lake', offset: [6, 2, 0] },
    ...['A1', 'T2', 'T4', 'T6', 'RE'].map((k) => ({ id: `em-${k.toLowerCase()}`, type: 'electricMeter', name: `${BLD[k].name} 总电表`, attachTo: `bld-${k}`, offset: [localSize(BLD[k]).w / 2 + 1, 3, localSize(BLD[k]).d / 2 + 1] })),
    ...indoorDevices,
    { id: 'dog-1-gps', type: 'vehicleGps', name: '定位 · 机器狗 01', attachTo: 'dog-1', offset: [0, 1.3, 0] },
    { id: 'dog-2-gps', type: 'vehicleGps', name: '定位 · 机器狗 02', attachTo: 'dog-2', offset: [0, 1.3, 0] },
    { id: 'shuttle-gps', type: 'vehicleGps', name: '定位 · 接驳车', attachTo: 'shuttle', offset: [0, 3, 0] },
    { id: 'guard-hm', type: 'helmet', name: '工牌 · 小周', attachTo: 'guard-dog', offset: head, visual: { prop: 'hr' } }
  ]
}
