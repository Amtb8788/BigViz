// Scene pack: 智慧园区. A tech park round a lake: six office towers, labs, canteen, apartments,
// plate-recognition gates, garage ramps, staff, guards and two inspection robot dogs.
// Data only; the prefabs live next to this file.

import { registerPrefab } from '../../prefabs/index.js'
import { indoorOf } from './floors.js'
import { BOARD, PAVE_Y, BLD, GATES, RAMPS, LAKE, terrain, ground, roads, localSize, CAMERA_BOUNDS } from './layout.js'
import { parkTower, parkLab, parkCanteen, parkApartment, homeMats } from './buildings.js'
import { smartPole, bikeDock, metroExit, parkSign, flagpoles, bikeLane } from './furniture.js'
import { parkGate, parkRamp, parkRailing } from './gates.js'
import { parkLake, upgradeWater } from './lake.js'
import { planting } from './planting.js'
import { people } from './people.js'
import { traffic, bindTraffic, driveTraffic } from './traffic.js'
import { shots, storyboards, autoDirector } from './shots.js'
import { SCENE_DEVICES } from './devices.js'

const PI = Math.PI
const prefabs = { parkTower, parkLab, parkCanteen, parkApartment, smartPole, bikeDock, metroExit, parkSign, flagpoles, bikeLane, parkGate, parkRamp, parkRailing, parkLake }
for (const [name, make] of Object.entries(prefabs)) registerPrefab(name, { make, animator: null, kind: 'structure' })

// ---------------------------------------------------------------- buildings
const LOOK = {
  A1: { tint: 'silver', lobby: 'full', crown: 'setback', sign: '蓝枫科技', outline: true, seed: 1 }, T2: { tint: 'blue', crown: 'fins', seed: 2, outline: true }, T3: { tint: 'green', seed: 3 },
  T4: { tint: 'silver', crown: 'fins', mast: true, sign: '蓝枫中心', outline: true, seed: 5 }, T5: { tint: 'blue', seed: 6 }, T6: { tint: 'green', crown: 'setback', seed: 7 },
  RW: { seed: 2 }, RE: { seed: 3 }, CT: { seed: 4 }, AP1: { seed: 5 }, AP2: { seed: 6, wall: '#d6cfc2' }, AP3: { seed: 7 }
}
const PREFAB = { tower: 'parkTower', lab: 'parkLab', canteen: 'parkCanteen', apartment: 'parkApartment' }
const buildings = Object.entries(BLD).map(([id, b]) => ({
  id: `bld-${id}`, prefab: PREFAB[b.kind], name: b.name, x: b.x, y: PAVE_Y, z: b.z, ry: b.ry, params: { ...localSize(b), floors: b.kind === 'apartment' ? b.floors - 1 : b.floors, ...LOOK[id] },
  solid: true, indoor: indoorOf(id, LOOK[id]), info: { role: `${b.floors} 层`, ring: Math.max(b.w, b.d) * 0.6 }
}))

const structures = [
  { id: 'lake', prefab: 'parkLake', name: '中心湖', x: LAKE.x, z: LAKE.z, info: false },
  ...GATES.map((g) => ({ id: g.id, prefab: 'parkGate', name: g.name, x: g.x, z: g.z, info: { role: '车牌识别道闸', ring: 7 } })),
  ...RAMPS.map((r) => ({ id: r.id, prefab: 'parkRamp', name: r.name, x: r.x, z: r.z, ry: Math.atan2(r.dir[0], r.dir[1]), params: { sign: `地下车库 ${r.name.slice(-2)}` }, info: { role: '车库出入口', ring: 6 } }))
]

// ---------------------------------------------------------------- street furniture
const poles = []
for (const s of [-1, 1]) for (let z = -72; z <= 80; z += 19) if (Math.abs(z - 46) > 7) poles.push([s * 120.6, z, s * Math.PI / 2])
for (let x = -105; x <= 105; x += 21) if (Math.abs(x - 59.5) > 7) poles.push([x, -80.6, Math.PI])
const lanePoles = [-80, -22, 18, 62].map((x) => [x, -25, 0]).concat([[-20, 74, Math.PI], [20, 74, Math.PI], [62, 30, -Math.PI / 2], [-62, 26, Math.PI / 2]])

const E = 129.75
const props = [
  { type: 'smartPole', y: 0.12, at: poles, params: { screen: false } },
  { type: 'smartPole', y: PAVE_Y, at: lanePoles, params: { h: 7, arm: 1.6 } },
  { type: 'bikeDock', y: 0, at: [[-22, -31.6, 0], [18, -31.6, 0]], params: { n: 14 } },
  { type: 'bikeDock', y: 0, x: 62, z: 47, ry: -Math.PI / 2, params: { n: 16, seed: 5 } },
  { type: 'metroExit', x: -14, z: 97, ry: Math.PI, params: { exit: 'A' } },
  { type: 'parkSign', x: 78, z: 92, y: PAVE_Y }, { type: 'parkSign', x: -78, z: 92, y: PAVE_Y },
  { type: 'planter', y: PAVE_Y, at: [[-9, 62, PI / 2], [9, 62, PI / 2], [-9, 78, PI / 2], [9, 78, PI / 2], [-9, 92, PI / 2], [9, 92, PI / 2]], params: { w: 6, d: 1.8 } },
  { type: 'flagpoles', x: -40, z: 78, y: PAVE_Y },
  { type: 'bikeLane', params: { rects: [[E, -88, E + 1.6, 100], [-E - 1.6, -88, -E, 100], [-E, -91.35, E, -89.75]], marks: [] } },
  { type: 'parkRailing', params: { runs: [[[139.4, -99], [139.4, 99]], [[-139.4, -99], [-139.4, 99]], [[-139.4, -99], [139.4, -99]], [[-118, 99], [-26, 99]], [[26, 99], [118, 99]]] } }
]

// ---------------------------------------------------------------- hooks
let live = null
const hooks = {
  setup(ctx, engine) {
    const lake = ctx.world.get('lake').rig
    const quality = engine.stage.quality
    if (engine.style === 'realistic') upgradeWater(lake, quality)
    live = { lake, ends: bindTraffic(ctx), size: { v: 0 } }
  },
  update(ctx, dt, engine) {
    if (!live) return
    const { lake } = live
    const night = engine.env.night, hour = ctx.clock.hour
    lake.frame++
    if (lake.mirror) {
      const u = lake.mirror.material.uniforms
      u.time.value += dt * 0.55
      // the mirror shader has its own sun: follow the real one, dim at night
      u.sunDirection.value.copy(engine.stage.sun.position).sub(engine.stage.sun.target.position).normalize()
      u.sunColor.value.copy(engine.stage.sun.color).multiplyScalar(1 - night * 0.95)
      u.waterColor.value.copy(lake.dayWater).multiplyScalar(1 - night * 0.85)
    }
    lake.fountain.update(dt, { on: hour > 7 && hour < 22.5, night, viewH: engine.stage.renderer.domElement.height, hue: (ctx.clock.elapsed * 0.03) % 1, wind: ctx.weather.mix.wind || 0 })
    lake.lamps.emissiveIntensity = night * 2.4
    // offices empty out in the evening, homes light up and go dark after midnight
    engine.env.windowsLit = hour > 6 && hour < 20 ? 0.9 : hour < 23 && hour >= 20 ? 0.6 : 0.2
    const home = night * (hour >= 17 && hour < 23.5 ? 1 : 0.12)
    for (const m of homeMats) m.emissiveIntensity = home * 1.3
    driveTraffic(ctx, live.ends, dt)
  },
  jump() { live?.lake.fountain.clear() },
  dispose() { live = null }
}

export default {
  meta: { id: 'park', title: '蓝枫科技园', subtitle: '智慧园区 · 实景孪生', eyebrow: 'SMART PARK', seed: 21, watermark: '蓝枫科技园' },
  board: BOARD,
  paveY: PAVE_Y + 0.05,
  style: 'realistic',
  desk: { seed: 3, plaque: { title: '蓝枫科技园', subtitle: 'Scale 1:500' } },
  clock: { dayStart: 1, dayEnd: 8, secondsPerDay: 240, daylight: 0.72, startDay: 1.42, loop: true },
  camera: { home: 'overview', bounds: CAMERA_BOUNDS, minDist: 3, maxDist: 360 },
  terrain, ground, roads, places: {}, props,
  entities: [...buildings, ...structures, ...planting, ...people, ...traffic],
  shots, storyboards, autoDirector, hooks,
  twin: SCENE_DEVICES,
  weather: 'clear'
}
