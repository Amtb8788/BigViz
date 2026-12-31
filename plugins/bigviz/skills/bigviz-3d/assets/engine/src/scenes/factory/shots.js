// Factory pack - camera shots. `cut: true` lifts the roof and the walls facing the camera.

export const shots = [
  { id: 'overview', name: '厂房剖视', sub: '揭顶看全线', type: 'static', cut: true, pos: [-70, 44, 62], look: [-22, 0, -6], fov: 46 },
  { id: 'outside', name: '厂区外景', sub: '联合厂房与动力站', type: 'static', pos: [-24, 6.4, 63], look: [44, 5.6, 34], fov: 56 },
  { id: 'weld', name: '焊装线', sub: '16 台弧焊机器人', type: 'static', pos: [-21, 3.4, 0.4], look: [-46, 1.4, 2.6], fov: 56 },
  { id: 'press', name: '冲压线', sub: '五台压机串联生产', type: 'dolly', path: [[-14, 3.2, -14.2], [12, 3, -13.6], [40, 3.4, -14.2]], look: [[-2, 2.6, -26], [14, 2.6, -26], [30, 2.6, -26]], dur: 45, fov: 58 },
  { id: 'dog', name: '机器狗巡检', sub: '冲压线热成像巡检', type: 'follow', entity: 'dog-1', relative: false, dist: 4.4, height: 1.3, angle: 0.5, lookY: 0.9, fov: 52 },
  { id: 'dogEye', name: '机器狗视角', sub: '云台相机', type: 'ride', entity: 'dog-1', offset: [0, 0.78, 0.35], lookAt: [0, 1.0, 10], fov: 68 },
  { id: 'agv', name: '跟随 AGV', sub: '潜伏顶升 · 自动配送', type: 'follow', entity: 'agv-2', dist: 5.6, height: 2.1, angle: Math.PI, lookY: 0.6, fov: 46 },
  { id: 'racks', name: '立体库', sub: '叉车出入库', type: 'static', pos: [56.6, 4.2, 10.4], look: [70, 3.2, -4], fov: 60 },
  { id: 'crane', name: '钢卷库', sub: '行车吊运钢卷', type: 'static', pos: [-46, 5.4, -14.4], look: [-66, 2.4, -27], fov: 56 },
  { id: 'docks', name: '发货月台', sub: '倒车靠台 · 叉车装车', type: 'static', pos: [50, 5.5, 58], look: [68, 2.2, 38], fov: 52 },
  { id: 'control', name: '指挥中心', sub: '控制室俯看车间', type: 'static', pos: [-68.4, 5.9, 32.4], look: [-78, 5, 27], fov: 66 },
  { id: 'walk', name: '自由漫游', sub: 'WASD 行走', type: 'walk', pos: [-8, 0, 13.4], yaw: Math.PI, eye: 1.75, auto: false }
]

const s = (shot, t, extra = {}) => ({ shot, t, ...extra })
export const storyboards = [
  { id: 'promo', name: '工厂宣传片 55s', letterbox: true, segments: [
    s('outside', 6, { lockHour: 9, speed: 1, weather: 'clear', caption: '智慧工厂', sub: '冲焊联合厂房' }),
    s('overview', 8, { caption: '一眼看全厂', sub: '冲压 · 焊装 · 立体库 · 发货' }), s('press', 9, { caption: '五机串联', sub: '机器人全自动传递' }),
    s('weld', 8, { caption: '柔性焊装', sub: '16 台机器人协同' }), s('dog', 8, { caption: '机器狗巡检', sub: '热成像测温' }),
    s('agv', 7, { caption: '物料自己走', sub: '12 台 AGV 配送' }), s('racks', 7, { caption: '立体仓储' })
  ] }
]
export const autoDirector = { milestone: (m) => m.shot || 'overview' }
