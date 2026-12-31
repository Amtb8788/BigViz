// Park pack - camera shots, storyboards, auto-director map.

export const shots = [
  { id: 'overview', name: '园区全景', sub: '湖心与楼群', type: 'dolly', path: [[118, 62, 132], [70, 54, 142], [10, 50, 144]], look: [[0, 12, 0]], dur: 60, fov: 42 },
  { id: 'lake', name: '湖畔', sub: '喷泉与总部大楼', type: 'static', pos: [52, 5.2, 30], look: [-20, 11, 6], fov: 52 },
  { id: 'dog', name: '机器狗巡检', sub: '跟拍环湖巡检', type: 'follow', entity: 'dog-1', dist: 4.6, height: 1.5, angle: 0.75, lookY: 0.55, fov: 42 },
  { id: 'dogEye', name: '机器狗视角', sub: '云台相机', type: 'ride', entity: 'dog-1', offset: [0, 0.78, 0.35], lookAt: [0, 0.95, 10], fov: 66 },
  { id: 'gate', name: '智慧大门', sub: '车牌识别 · 抬杆放行', type: 'static', pos: [112, 4.6, 101], look: [127, 2.6, 84], fov: 50 },
  { id: 'ramp', name: '地下车库', sub: '车辆进出坡道', type: 'static', pos: [131.5, 4.4, 39], look: [111, -0.6, 47], fov: 50 },
  { id: 'plaza', name: '总部广场', sub: '上下班人流', type: 'static', pos: [-6, 3.2, 86], look: [-36, 9, 50], fov: 54 },
  { id: 'walkway', name: '楼前步道', sub: '行人视角', type: 'street', path: [[-62, 0, -25.6], [-34, 0, -25.6], [-4, 0, -25.6], [22, 0, -25.6]], look: [40, 0, -34], eye: 1.75, lookY: 5, dur: 45, fov: 60, clear: 1.4 },
  { id: 'dog2', name: '楼前巡检', sub: '黄色机器狗', type: 'follow', entity: 'dog-2', dist: 5, height: 1.7, angle: -0.8, lookY: 0.6, fov: 44 },
  { id: 'orbit', name: '环绕', sub: '慢速环绕湖面', type: 'orbit', center: [0, 8, 4], radius: 128, height: 40, speed: 0.035, start: 0.4, fov: 40 },
  { id: 'top', name: '总平面', sub: '俯视', type: 'top', center: [0, 0, 0], height: 300, tilt: 6, fov: 36 },
  { id: 'walk', name: '自由漫游', sub: 'WASD 行走', type: 'walk', pos: [0, 0, 74], yaw: Math.PI, eye: 1.75, auto: false }
]

const s = (shot, t, extra = {}) => ({ shot, t, ...extra })
export const storyboards = [
  { id: 'promo', name: '园区宣传片 50s', letterbox: true, segments: [
    s('overview', 8, { lockHour: 9.5, speed: 1, weather: 'clear', caption: '蓝枫科技园', sub: '一座会思考的园区' }),
    s('gate', 7, { caption: '无感通行', sub: '车牌识别 · 自动抬杆' }),
    s('dog', 8, { caption: '机器狗巡检', sub: '每日四次环湖巡检' }),
    s('dogEye', 5, { caption: '第一视角', sub: '画面实时回传' }),
    s('walkway', 8, { lockHour: 12, caption: '办公街区', sub: '步行五分钟生活圈' }),
    s('lake', 7, { lockHour: 18.4, caption: '傍晚湖畔' }),
    s('orbit', 7, { lockHour: 20.2, caption: '蓝枫之夜', sub: '灯光与喷泉' })
  ] }
]
export const autoDirector = { milestone: (m) => m.shot || 'overview' }
