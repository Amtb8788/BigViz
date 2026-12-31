// Factory pack - operators, inspectors, control-room staff, visitors and two robot dogs.

import { WELD } from './layout.js'

const Y = 0.07 // epoxy floor
const PI = Math.PI
const p = (x, z, yaw) => ({ x, z, y: Y, ...(yaw == null ? {} : { yaw }) })
const walk = (x, z, yaw) => ({ do: 'walk', to: p(x, z, yaw), speed: [1.15, 1.35] })
const act = (anim, a, b = a) => ({ do: 'anim', anim, t: [a, b] })

const worker = (id, name, role, duty, spawn, steps, extra = {}) => ({
  id, prefab: 'worker', name, params: { role, seed: id.length * 3 + id.charCodeAt(id.length - 1) }, info: { role: duty },
  agent: { walkSpeed: 1.3, plans: [...(extra.plans || []), { id: 'duty', spawn, steps }] }
})

/** one operator loads parts at the line start, one takes them off at the end */
const lineCrew = (k, z, s) => [
  worker(`load-${k}`, `上件工 ${k.toUpperCase()}`, 'worker', '焊装上件', p(-73, z), [
    walk(-73.2, z + s * 1.6, PI), { do: 'waitFor', signal: `weld${k.toUpperCase()}.load`, timeout: 90 }, { do: 'carry', item: 'box' }, walk(WELD.load - 5.4, z, PI / 2), act('inspect', 1.5, 2), { do: 'carry', item: null },
    { do: 'signal', name: `weld${k.toUpperCase()}.loaded` }
  ]),
  worker(`unload-${k}`, `下件工 ${k.toUpperCase()}`, 'worker', '焊装下件', p(-20.4, z), [
    walk(-20.6, z, -PI / 2), { do: 'waitFor', signal: `weld${k.toUpperCase()}.unload`, timeout: 90 }, act('inspect', 2, 3), { do: 'carry', item: 'box' }, walk(-18.6, z + s * 1.4, PI / 2), { do: 'carry', item: null }
  ])
]

/** a stopped weld line calls the maintenance engineer */
const repair = (id, z) => ({ id: `repair-${id}`, preempt: true, interruptible: false, when: { signal: `${id}.fault` }, steps: [
  { do: 'clear', name: `${id}.fault` }, { do: 'say', text: '收到报警，马上到', t: 3 },
  { do: 'walk', to: (c) => p(c.world.getVar(`${id}.faultX`) + 1.6, z), run: true, speed: 2.4 }, act('radio', 3), act('weld', 6, 9),
  { do: 'signal', name: `${id}.repaired` }, { do: 'say', text: '故障排除，恢复生产', t: 3 }
] })

const crew = [
  ...lineCrew('a', WELD.A, -1), ...lineCrew('b', WELD.B, 1),
  worker('press-op1', '冲压操作员', 'worker', '冲压线首', p(-16.5, -20.6), [walk(-16.5, -20.6, PI), act('inspect', 5, 8), walk(-9, -20.4, PI), act('clipboard', 4, 7)]),
  worker('press-op2', '线尾检验员', 'safety', '冲压件外观检验', p(41, -23.2), [walk(41, -23.4, PI), act('inspect', 6, 10), walk(47.4, -26, -PI / 2), act('clipboard', 3, 5)]),
  worker('fixer', '维修工程师', 'foreman', '设备维修 · 响应报警', p(-30, 13.5), [walk(-46, 13.5, PI), act('clipboard', 4, 7), walk(-8, 13.5), walk(-8, -17.2, PI), act('radio', 3, 5), walk(-8, 13.5)],
    { plans: [repair('weldA', -1.5), repair('weldB', 1.5)] }),
  worker('lead', '班组长 老陈', 'foreman', '现场管理', p(2, 13.5), [walk(20, 13.5), walk(20, 22.6, 0), act('talk', 5, 8), walk(20, 13.5), walk(-20, 13.5), act('clipboard', 4, 7)]),
  ...[16, 21.4, 26.8].map((x, i) => worker(`qc-${i + 1}`, `质检员 ${i + 1}`, 'safety', '三坐标检测', p(x, 23.4), [walk(x, 23.3, 0), act('inspect', 8, 14), walk(x + 1.2, 22.6, PI / 2), act('clipboard', 4, 6)])),
  ...[-6, 1, 5].map((x, i) => worker(`pick-${i + 1}`, `配料员 ${i + 1}`, 'worker', '料箱超市配料', p(x, 18.6), [
    walk(x, 18.7, 0), act('inspect', 3, 5), { do: 'carry', item: 'box' }, walk(x - 1.5, 17.3, PI), { do: 'carry', item: null }, act('idle', 2, 4)])),
  worker('dock-1', '月台理货员', 'safety', '发货核对', p(66, 29), [walk(66, 29, PI / 2), act('clipboard', 5, 8), walk(74, 29, -PI / 2), act('clipboard', 5, 8)]),
  worker('welder-1', '工装焊工', 'welder', '夹具修补', p(-47, 25), [act('weld', 20, 30), act('inspect', 4)])
]

// control room staff stand on the upper floor (4 m)
const control = [[-81, 28.6], [-77.6, 28.6], [-74.2, 28.6], [-79.4, 31.6]].map(([x, z], i) => ({
  id: `ctrl-${i}`, prefab: 'civilian', name: `调度员 ${i + 1}`, params: { seed: 60 + i }, info: { role: '生产调度' },
  agent: { plans: [{ id: 'watch', spawn: { x, z, y: 4.06, yaw: i % 2 ? 0 : PI }, steps: [act('idle', 10, 16), act('phone', 4, 7)] }] }
}))

const tour = [[-60, 13.5], [-46, 13.5], [-20, 13.5], [-8, 13.5], [-8, -17.2], [8, -17.2], [28, -17.2], [8, -17.2], [-8, -17.2], [-8, 13.5], [-20, 13.5]]
const visitors = [0, 1, 2, 3].map((i) => ({
  id: `visitor-${i}`, prefab: i ? 'civilian' : 'worker', name: i ? `参观客户 ${i}` : '讲解员', params: { seed: 80 + i, role: 'visitor' }, info: { role: i ? '来访客户' : '参观讲解' },
  agent: { walkSpeed: 1.05, plans: [{ id: 'tour', spawn: p(-62 - i * 1.1, 13.2 + (i % 2) * 0.7), steps: tour.flatMap(([x, z], k) => [
    { do: 'walk', to: p(x - (i % 2) * 0.9, z + (i > 1 ? 0.7 : 0) - 0.3), speed: 1.05 + i * 0.01 }, ...(k % 2 ? [{ do: 'face', to: { x: k > 3 && k < 8 ? x : -46, z: k > 3 && k < 8 ? -26 : 0 } }, i ? act('idle', 8) : act('talk', 8)] : [])
  ]) }] }
}))

// ---------------------------------------------------------------- robot dogs
const check = (text, face) => [...(face ? [{ do: 'face', to: face }] : []), act('inspect', 5), { do: 'log', text, icon: '🐕' }]
const dog = (id, name, tint, desc, spawn, steps) => ({ id, prefab: 'robotDog', name, params: { tint }, info: { role: '设备巡检', desc, ring: 1 }, agent: { walkSpeed: 1.2, plans: [{ id: 'patrol', spawn, steps }] } })
const trot = (x, z) => ({ do: 'walk', to: p(x, z), speed: 1.2 })
const dogs = [
  dog('dog-1', '巡检机器狗 01', '#e0a02a', '沿冲压线巡检，用热成像检查压机轴承温度。', p(4, -17.3), [
    ...[[0, 'P2'], [10, 'P3'], [20, 'P4'], [30, 'P5']].flatMap(([x, n]) => [trot(x, -17.3), ...check(`巡检犬：${n} 轴承温度正常`, { x, z: -26 })]),
    trot(46.5, -17.3), trot(46.5, 13.5), ...check('巡检犬：立体库通道畅通', { x: 60, z: 6 }), trot(-8, 13.5), trot(-8, -17.3), trot(-2, -17.3), ...check('巡检犬：P1 油压正常', { x: -10, z: -26 })
  ]),
  dog('dog-2', '巡检机器狗 02', '#c9ccd0', '沿焊装线参观通道巡检，检查气压、漏水和安全围栏。', p(-58, 13.5), [
    trot(-46, 13.5), ...check('巡检犬：焊装 B 线围栏完好', { x: -46, z: 6 }), trot(-24, 13.5), ...check('巡检犬：充电区温度正常', { x: -24, z: 20 }),
    trot(-46, 13.6), trot(-66, 13.5), ...check('巡检犬：压缩空气无泄漏', { x: -66, z: 6 })
  ])
]

export const people = [...crew, ...control, ...visitors, ...dogs]
