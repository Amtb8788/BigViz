// Park pack - people and the inspection robot dogs. Everybody walks the pedestrian network
// of layout.js (shortest route between doors), a little off the centre line.

import { registerStep } from '../../systems/steps.js'
import { approachAngle, clamp } from '../../core/math.js'
import { LAKE, WALK, DOORS, walkRoute } from './layout.js'
import { BENCHES } from './lake.js'

const Y = 0.17 // top of the paving
const HALF = Math.PI / 2
const at = ([x, z], dx = 0, dz = 0) => ({ x: x + dx, z: z + dz, y: Y })

/** Walk beside another entity, matching its pace: { do:'escort', entity, side, back, t } */
registerStep('escort', {
  start(c, e, s, st) { st.t = s.t ?? 60 },
  update(c, e, s, st, dt) {
    const a = e.agent
    const lead = c.world.get(s.entity)?.agent
    if (!lead || (st.t -= dt) <= 0) { a.speed = 0; a.anim = 'idle'; return true }
    const sn = Math.sin(lead.yaw), cs = Math.cos(lead.yaw)
    const dx = lead.x + cs * s.side - sn * s.back - a.x, dz = lead.z - sn * s.side - cs * s.back - a.z
    const d = Math.hypot(dx, dz)
    const moving = d > (a.speed > 0 ? 0.15 : 0.7)
    a.speed = moving ? clamp(d * 1.1, 0.5, 1.9) : 0
    a.anim = moving ? 'walk' : 'idle'
    a.yaw = approachAngle(a.yaw, moving ? Math.atan2(dx, dz) : Math.atan2(lead.x - a.x, lead.z - a.z), 3.5 * dt)
    if (moving) { const k = Math.min(d, a.speed * dt) / d; a.x += dx * k; a.z += dz * k }
    return false
  }
}, '随行巡检')

const walk = (p, speed) => ({ do: 'walk', to: p, speed })

/** leave one door, cross the park, go in at another */
function trip(from, to, off, speed) {
  const A = DOORS[from], B = DOORS[to]
  const out = [...A.enter].reverse(), mid = walkRoute(A.node, B.node)
  return [
    { do: 'teleport', to: at(out[0]) }, { do: 'show' },
    ...out.slice(1).map((p) => walk(at(p), speed)),
    ...mid.map((p, i) => walk(at(p, i ? off : 0, i ? off * 0.6 : 0), speed)),
    { do: 'anim', anim: 'phone', t: [2, 4], chance: 0.25 },
    ...B.enter.map((p) => walk(at(p), speed)),
    { do: 'hide' }, { do: 'wait', t: [4, 25], label: '在楼内' }
  ]
}

const ROUNDS = [
  ['A1', 'CT', 'A1'], ['T2', 'CT', 'T2'], ['T6', 'A1', 'T6'], ['T3', 'T4', 'T3'], ['T4', 'CT', 'T4'], ['T5', 'T2', 'T5'], ['RW', 'T6', 'RW'], ['RE', 'T2', 'RE'],
  ['AP1', 'T3', 'AP1'], ['AP2', 'T4', 'AP2'], ['AP3', 'T5', 'AP3'], ['A1', 'T4', 'A1'], ['T6', 'CT', 'T6'], ['T3', 'CT', 'T3']
]
const JOB = ['研发工程师', '产品经理', '实验员', '设计师', '行政', '访客']
const commuters = ROUNDS.flatMap((r, k) => [0, 1].map((n) => {
  const i = k * 2 + n
  const round = n ? [r[1], r[0], r[1]] : r
  const off = ((i * 7) % 5) * 0.32 - 0.64
  const speed = 1.2 + ((i * 3) % 5) * 0.07
  const [first, second] = [trip(round[0], round[1], off, speed), trip(round[1], round[2], -off, speed)]
  // seat half of them somewhere on the route, so the park is alive from the first frame
  const start = walkRoute(DOORS[round[0]].node, DOORS[round[1]].node)
  const p = start[Math.floor(start.length * ((i % 4) / 4))]
  return {
    id: `staff-${i}`, prefab: 'civilian', name: `${JOB[i % JOB.length]} ${i + 1}`, params: { seed: 40 + i }, info: { role: JOB[i % JOB.length] },
    agent: { walkSpeed: speed, init: { met: false }, plans: [
      { id: 'arrive', when: { test: (c, e) => !e.agent.met }, spawn: at(p, off), loop: false, steps: [
        ...start.slice(start.indexOf(p) + 1).map((q) => walk(at(q, off, off * 0.6), speed)), ...DOORS[round[1]].enter.map((q) => walk(at(q), speed)),
        // `met` last: it ends this plan at once
        { do: 'hide' }, { do: 'wait', t: [3, 18] }, { do: 'set', agent: { met: true } }] },
      { id: 'round', steps: [...second, ...first] }
    ] }
  }
}))

const lake = (i, k = 1) => { const t = (i * Math.PI) / 8; return { x: LAKE.path.rx * k * Math.cos(t), z: LAKE.z + LAKE.path.rz * k * Math.sin(t), y: Y } }
const lap = (from, dir, k, step) => Array.from({ length: 16 }, (_, i) => step(lake(from + dir * (i + 1), k), i)).flat()

const strollers = [0, 1, 2, 3, 4].map((i) => ({
  id: `stroll-${i}`, prefab: 'civilian', name: `湖边散步 ${i + 1}`, params: { seed: 90 + i }, info: { role: '湖边散步' },
  agent: { plans: [{ id: 'lap', spawn: lake(i * 3.2, 1.012 + i * 0.006), steps: lap(i * 3.2, i % 2 ? -1 : 1, 1.012 + i * 0.006, (p, n) => [
    walk(p, 1.05 + i * 0.05), ...(n % 5 === i ? [{ do: 'face', to: { x: LAKE.x, z: LAKE.z } }, { do: 'anim', anim: 'photo', t: [3, 6] }] : [])
  ]) }] }
}))

const seated = [0, 2, 3, 5, 6].map((b, i) => {
  const s = BENCHES[b]
  return {
    id: `rest-${i}`, prefab: 'civilian', name: `长椅休息 ${i + 1}`, params: { seed: 120 + i * 3 }, info: { role: '湖边休息' },
    agent: { plans: [{ id: 'sit', spawn: { x: s.x + Math.cos(s.yaw) * 0.4, z: s.z - Math.sin(s.yaw) * 0.4, y: Y, yaw: s.yaw }, steps: [{ do: 'anim', anim: 'sit', t: [30, 60] }] }] }
  }
})

const guard = (id, name, spawn, steps) => ({ id, prefab: 'worker', name, params: { role: 'guard', seed: id.length }, info: { role: '园区安保' }, agent: { walkSpeed: 1.3, plans: [{ id: 'duty', spawn, steps }] } })
const post = (x, z, yaw) => [walk({ x, z, y: Y, yaw }, 1.2), { do: 'anim', anim: 'idle', t: [8, 14] }, walk({ x: x + 2.4, z, y: Y, yaw }, 1.2), { do: 'anim', anim: 'idle', t: [6, 10] }]
const guards = [
  guard('guard-se', '东南门保安', { x: 117, z: 84, y: Y, yaw: HALF }, post(117, 84, HALF)),
  guard('guard-sw', '西南门保安', { x: -119, z: 84, y: Y, yaw: -HALF }, post(-119, 84, -HALF)),
  guard('guard-dog', '巡检员 小周', { x: 45.5, z: 7, y: Y }, [{ do: 'escort', entity: 'dog-1', side: 1.1, back: 0.7, t: 600 }])
]

// ---------------------------------------------------------------- robot dogs
const inspect = (text, t = 5) => [{ do: 'anim', anim: 'inspect', t }, { do: 'log', text, icon: '🐕' }]
const DOG_STOPS = { 2: '巡检犬：湖岸护栏正常', 7: '巡检犬：西侧步道灯正常', 11: '巡检犬：喷泉水泵声音正常' }
const N = WALK.nodes
const FRONT = ['W-92', 'W-69', 'W-52', 'W-32', 'W-12', 'W0', 'W8', 'W28', 'W50', 'W74', 'W92']
const dogs = [
  {
    id: 'dog-1', prefab: 'robotDog', name: '巡检机器狗 01', params: { tint: '#c9ccd0' }, info: { role: '环湖巡检', desc: '沿湖岸步道巡检护栏、灯具和水泵，云台相机回传画面。' },
    agent: { walkSpeed: 1.1, plans: [{ id: 'lake', spawn: lake(0, 0.975), steps: lap(0, 1, 0.975, (p, i) => [walk(p, 1.1), ...(DOG_STOPS[i] ? inspect(DOG_STOPS[i]) : [])]) }] }
  },
  {
    id: 'dog-2', prefab: 'robotDog', name: '巡检机器狗 02', params: { tint: '#e0a02a' }, info: { role: '楼前巡检', desc: '沿办公楼前步道往返，检查门禁、消防通道和共享单车停放。' },
    agent: { walkSpeed: 1.2, plans: [{ id: 'front', spawn: at(N['W-92'], 0, 1.4), steps: [...FRONT.slice(1), ...[...FRONT].reverse().slice(1)].flatMap((n, i) => [
      walk(at(N[n], 0, i < 10 ? 1.4 : -1.2), 1.2), ...(i % 4 === 2 ? inspect(`巡检犬：${['消防通道畅通', '门禁设备正常', '单车停放整齐'][i % 3]}`, 4) : [])]) }] }
  }
]

export const people = [...commuters, ...strollers, ...seated, ...guards, ...dogs]
