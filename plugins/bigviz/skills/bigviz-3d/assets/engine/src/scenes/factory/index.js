// Scene pack: 智慧工厂. Stamping and body-in-white hall: tandem press line, two robot weld
// lines, AGV loop, high-bay store, overhead cranes, docks, control room, robot dogs.

import * as THREE from 'three'
import { registerPrefab } from '../../prefabs/index.js'
import { registerAnimator } from '../../systems/animator.js'
import { box, group } from '../../prefabs/kit.js'
import { colorMat, glowMat } from '../../render/materials.js'
import { BOARD, HALL, WELD, COIL_POOL, ground, roads, places } from './layout.js'
import { hall, officeBlock, andon } from './shell.js'
import { press, destacker, exitConveyor } from './press.js'
import { robot } from './robot.js'
import { weldCell } from './cell.js'
import { bridgeCrane, animateBridgeCrane } from './crane.js'
import { coil, coilSaddle, flowRack, toteStack, palletRack, palletLoad, partRack, dieBlock, qcTable, blankingLine } from './storage.js'
import { agv, animateAgv, eForklift, animateForklift, coilTruck, boxTruck } from './vehicles.js'
import { shed, coolingTower, transformer, gatehouse, pipeRack } from './site.js'
import { PressLine, WeldLine } from './lines.js'
import { crane1, crane2, agvs, forklifts, trucks } from './fleet.js'
import { people } from './crew.js'
import { buildings } from './floors.js'
import { machines, props, hallEntity, weldX } from './plant.js'
import { shots, storyboards, autoDirector } from './shots.js'
import { SCENE_DEVICES } from './devices.js'

// ---------------------------------------------------------------- prefabs
const agvCharger = () => ({ object: group(box(0.7, 1.3, 0.35, colorMat('#e9ecef', 0.45, 0.1), { base: true }), box(0.3, 0.2, 0.02, glowMat('#37e08b', 1.2), { y: 1.05, z: -0.18, cast: false }), box(0.9, 0.12, 0.5, colorMat('#3b4045', 0.5, 0.5), { base: true, z: -0.3 })) })
const still = { hall, officeBlock, andon, press, destacker, exitConveyor, robot, weldCell, coil, coilSaddle, flowRack, toteStack, palletRack, palletLoad, partRack, dieBlock, qcTable, blankingLine, shed, coolingTower, transformer, gatehouse, pipeRack, agvCharger }
for (const [name, make] of Object.entries(still)) registerPrefab(name, { make, animator: null, kind: 'structure' })
registerAnimator('bridgeCrane', animateBridgeCrane)
registerAnimator('agv', animateAgv)
registerAnimator('eForklift', animateForklift)
registerPrefab('bridgeCrane', { make: bridgeCrane, animator: 'bridgeCrane', kind: 'machine' })
registerPrefab('agv', { make: agv, animator: 'agv', kind: 'vehicle', length: 1.8 })
registerPrefab('eForklift', { make: eForklift, animator: 'eForklift', kind: 'vehicle', length: 3.2 })
registerPrefab('reachTruck', { make: (p) => eForklift({ ...p, reach: true }), animator: 'eForklift', kind: 'vehicle', length: 3.2 })
registerPrefab('coilTruck', { make: coilTruck, animator: 'vehicle', kind: 'vehicle', length: 11 })
registerPrefab('boxTruck', { make: boxTruck, animator: 'vehicle', kind: 'vehicle', length: 9.6 })

// ---------------------------------------------------------------- hooks
let live = null
const SHOT_IDS = new Set(shots.map((s) => s.id))
const setVisible = (w, ids, on) => { for (const id of ids) w.get(id).object3d.visible = on }
const POOL = COIL_POOL.map((_, i) => `coil-pool-${i}`)

/** state that belongs to no agent: storage places, dies, line controllers */
function startState(w) {
  for (const k of ['coil.truck', 'die.order', 'die.roll', 'die.rolled']) w.setVar(k, 0)
  setVisible(w, ['die-old', 'slot-1', 'slot-2', 'slot-3', 'slot-4', ...POOL.slice(1)], false)
  setVisible(w, ['p3-lowdie', 'die-new', 'fg-stage', 'fg-stage2', POOL[0]], true)
  for (const line of [live.press, live.weldA, live.weldB]) line.reset()
  live.hour = null
}

/** P3 gets another die at 09:30 on every second day */
function orderDies(ctx) {
  const { hour, wholeDay } = ctx.clock
  if (live.hour != null && live.hour < 9.5 && hour >= 9.5 && hour < 12 && wholeDay % 2 === 0) ctx.world.setVar('die.order', 1)
  live.hour = hour
}

/** lift the roof and the near walls while a `cut` shot (or free orbit after one) is active */
function cutAway(E, rig) {
  const shot = E.camera.shot
  const t = E.camera.pose.look
  // the pack's own shots say whether to cut; focus / follow on a picked object cut when it is indoors
  if (shot) live.cut = SHOT_IDS.has(shot.id) ? !!shot.cut : Math.abs(t.x) < HALL.x1 && Math.abs(t.z) < HALL.z1
  // looking into the office from above: the rafters over it would cross the picture
  const I = E.twin?.interior
  rig.nook.visible = !(I?.active && I.view.id === 'office')
  E.env.indoor = openHall(rig, live.cut, E.camera.camera.position) ? 1 : 0
}

/** show the hall cut open or closed for a camera at `c`; returns whether it stands indoors */
function openHall(rig, cut, c) {
  const inside = Math.abs(c.x) < HALL.x1 && Math.abs(c.z) < HALL.z1 && c.y < HALL.eave
  const open = cut && !inside
  rig.roof.visible = !open
  rig.walls.s.visible = !(open && c.z > HALL.z1)
  rig.walls.n.visible = !(open && c.z < HALL.z0)
  rig.walls.e.visible = !(open && c.x > HALL.x1)
  rig.walls.w.visible = !(open && c.x < HALL.x0)
  return inside
}

/** bay lighting: a few real lamps under the roof, no shadows */
function bayLights(E) {
  return [-66, -22, 22, 66].flatMap((x) => [-24, 0, 24].map((z) => {
    const l = new THREE.PointLight('#fff3e2', 0, 52, 1.5)
    l.position.set(x, 11.4, z)
    E.stage.scene.add(l)
    return l
  }))
}

const repaint = (id, line) => { const e = live.world.get(id); e?.rig.screen.draw((g, w, h) => line.draw(g, w, h)) }

const hooks = {
  setup(ctx, E) {
    const w = ctx.world
    const robots = (k) => WELD.stations.flatMap((_, i) => [`wr-${k}${i * 2 + 1}`, `wr-${k}${i * 2 + 2}`])
    live = {
      world: w, cut: true, /* the scene opens on the cut-away overview */ paint: 0, hall: w.get('hall').rig,
      press: new PressLine(E),
      weldA: new WeldLine(E, { id: 'weldA', name: '焊装 A 线', z: WELD.A, cell: 'cell-a', robots: robots('a'), X: weldX }),
      weldB: new WeldLine(E, { id: 'weldB', name: '焊装 B 线', z: WELD.B, cell: 'cell-b', robots: robots('b'), X: weldX })
    }
    w.add({ id: 'p3-lowdie', kind: 'prop', name: 'P3 下模', object3d: w.get('p3').rig.lowDie, rig: {}, tags: [], info: null })
    live.lamps = bayLights(E)
    startState(w)
  },
  jump(ctx) {
    if (live) startState(ctx.world)
  },
  update(ctx, dt, E) {
    if (!live) return
    const w = ctx.world
    const night = E.env.night
    live.press.update(dt)
    live.weldA.update(dt)
    live.weldB.update(dt)
    orderDies(ctx)
    const feed = Math.max(0, w.getVar('coil.feed') - dt * 0.0022)
    w.setVar('coil.feed', feed)
    w.setVar('coil.stock', POOL.filter((id) => w.get(id).object3d.visible).length)
    w.get('coil-feed').object3d.visible = feed > 0.02
    for (const id of ['ct-1', 'ct-2']) w.get(id).rig.fan.rotation.y += dt * 7
    cutAway(E, live.hall)
    live.hall.winGlow.emissiveIntensity = 0.35 + (1 - night) * 0.35
    live.hall.skyMat.emissiveIntensity = 0.05 + (1 - night) * 0.5
    for (const l of live.lamps) l.intensity = 95
    // boards repaint twice a second
    if ((live.paint += dt) > 0.5) {
      live.paint = 0
      repaint('andon-press', live.press)
      repaint('andon-a', live.weldA)
      repaint('andon-b', live.weldB)
      repaint('office', live.press)
    }
  },
  /** thumbnails: the hall as this shot shows it */
  view(ctx, shot, pos) {
    openHall(live.hall, shot ? !!shot.cut : live.cut, pos)
  },
  dispose() { live = null }
}

export default {
  meta: { id: 'factory', title: '智慧工厂', subtitle: '冲焊联合厂房 · 实景孪生', eyebrow: 'SMART FACTORY', seed: 11, watermark: '智慧工厂' },
  board: BOARD,
  style: 'realistic',
  desk: { seed: 3, plaque: { title: '智慧工厂', subtitle: 'Scale 1:400' } },
  clock: { dayStart: 1, dayEnd: 8, secondsPerDay: 300, daylight: 0.72, startDay: 1.42, loop: true },
  camera: { home: 'overview', bounds: { x: 120, z: 100 }, minDist: 3, maxDist: 320 },
  ground, roads, places, props,
  entities: [hallEntity, ...machines, ...buildings, crane1, crane2, ...agvs, ...forklifts, ...trucks, ...people],
  vars: { 'coil.feed': 0.8, 'coil.truck': 0, 'coil.stock': 1, 'die.order': 0, 'die.roll': 0, 'die.rolled': 0 },
  shots, storyboards, autoDirector, hooks,
  twin: SCENE_DEVICES,
  weather: 'clear'
}
