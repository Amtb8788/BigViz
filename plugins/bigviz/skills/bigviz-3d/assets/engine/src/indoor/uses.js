// What rooms and floors are for. Pure data (no three.js): room types with their floor
// finish and fittings, and the room mix of every kind of floor.

/**
 * Room types. name; k = width weight when a strip is shared; open = no wall to the corridor;
 * glass = glazed towards the corridor; finish = floor material; per = m² per seat;
 * dev = indoor devices ([type, name, height]) a demo floor gets there.
 */
export const ROOMS = {
  lobby: { name: '大堂', k: 3, open: true, finish: 'stone', per: 14, dev: [['camera', '大堂摄像机', 2.8], ['accessGate', '大堂闸机', 1.2]] },
  lounge: { name: '休息区', k: 1.4, open: true, finish: 'wood', per: 5, dev: [['indoorEnv', '休息区环境', 2.4]] },
  cafe: { name: '咖啡吧', k: 1.4, open: true, finish: 'wood', per: 4, dev: [['indoorEnv', '咖啡吧环境', 2.4]] },
  security: { name: '消防安防控制室', k: 1.4, glass: true, finish: 'raised', per: 8, dev: [['electricMeter', '控制室配电', 1.8]] },
  mail: { name: '收发室', k: 1, finish: 'tile', per: 12, dev: [['camera', '收发室摄像机', 2.6]] },
  office: { name: '开放办公区', k: 2.4, open: true, finish: 'carpet', per: 7, dev: [['indoorEnv', '办公区环境', 2.4], ['camera', '办公区摄像机', 2.7]] },
  manager: { name: '经理室', k: 1, glass: true, finish: 'carpet', per: 9, dev: [] },
  meeting: { name: '会议室', k: 1.1, glass: true, finish: 'carpetWarm', per: 3, dev: [['indoorEnv', '会议室环境', 2.4]] },
  boardroom: { name: '大会议室', k: 1.8, glass: true, finish: 'wood', per: 2.6, dev: [['indoorEnv', '大会议室环境', 2.4]] },
  pantry: { name: '茶水间', k: 0.9, open: true, finish: 'tile', per: 5, dev: [['waterMeter', '茶水间水表', 1.0]] },
  server: { name: '数据机房', k: 3, glass: true, finish: 'raised', per: 60, dev: [['indoorEnv', '机房温湿度', 2.4], ['electricMeter', '机房配电柜', 1.8], ['camera', '机房摄像机', 2.7]] },
  ups: { name: '电池间', k: 1, finish: 'epoxy', per: 60, dev: [['electricMeter', 'UPS 配电', 1.8]] },
  control: { name: '监控中心', k: 1.8, glass: true, finish: 'raised', per: 6, dev: [['indoorEnv', '监控中心环境', 2.4]] },
  expo: { name: '展厅', k: 3, open: true, finish: 'stone', per: 9, dev: [['camera', '展厅摄像机', 2.8], ['indoorEnv', '展厅环境', 2.6]] },
  gym: { name: '健身房', k: 2, open: true, finish: 'rubber', per: 8, dev: [['indoorEnv', '健身房环境', 2.4]] },
  games: { name: '活动室', k: 1.6, open: true, finish: 'wood', per: 9, dev: [] },
  reading: { name: '阅览室', k: 1.4, glass: true, finish: 'wood', per: 4, dev: [['indoorEnv', '阅览室环境', 2.4]] },
  dining: { name: '就餐区', k: 3, open: true, finish: 'tile', per: 2.2, dev: [['camera', '就餐区摄像机', 3], ['indoorEnv', '就餐区环境', 2.6]] },
  privateDining: { name: '包间', k: 1, glass: true, finish: 'wood', per: 3, dev: [] },
  kitchen: { name: '后厨', k: 2, finish: 'tile', per: 10, dev: [['indoorEnv', '后厨烟感', 2.6], ['waterMeter', '后厨水表', 1]] },
  lab: { name: '理化实验室', k: 1.6, glass: true, finish: 'epoxy', per: 7, dev: [['indoorEnv', '实验室环境', 2.4]] },
  clean: { name: '洁净实验室', k: 1.6, glass: true, finish: 'epoxy', per: 9, dev: [['indoorEnv', '洁净室环境', 2.4]] },
  proto: { name: '样机间', k: 1.6, glass: true, finish: 'epoxy', per: 9, dev: [['camera', '样机间摄像机', 2.7]] },
  store: { name: '储藏间', k: 0.8, finish: 'epoxy', per: 40, dev: [] },
  flat: { name: '一居室', k: 1, finish: 'wood', per: 20, dev: [] },
  laundry: { name: '洗衣房', k: 1, glass: true, finish: 'tile', per: 8, dev: [['waterMeter', '洗衣房水表', 1]] },
  power: { name: '配电室', k: 1, finish: 'epoxy', per: 60, dev: [['electricMeter', '低压配电柜', 1.8], ['indoorEnv', '配电室环境', 2.6]] },
  compressor: { name: '空压机房', k: 1.4, open: true, finish: 'epoxy', per: 60, dev: [['electricMeter', '空压机电表', 1.8]] },
  chiller: { name: '制冷机房', k: 1.6, open: true, finish: 'epoxy', per: 60, dev: [['waterMeter', '冷冻水流量', 1.2], ['indoorEnv', '机房环境', 2.6]] },
  racking: { name: '货架区', k: 3, open: true, finish: 'epoxy', per: 80, dev: [['camera', '货架区摄像机', 4], ['indoorEnv', '库区温湿度', 3]] },
  receiving: { name: '收发货区', k: 2, open: true, finish: 'epoxy', per: 50, dev: [['camera', '收货口摄像机', 4]] },
  // building core and circulation
  lifts: { name: '电梯厅', open: true, finish: 'stone', per: 0, dev: [['camera', '电梯厅摄像机', 2.6]] },
  shaft: { name: '电梯井', finish: 'epoxy', per: 0, dev: [], still: true },
  stairs: { name: '楼梯间', finish: 'epoxy', per: 0, dev: [] },
  wc: { name: '卫生间', finish: 'tile', per: 0, dev: [] },
  riser: { name: '弱电间', finish: 'epoxy', per: 0, dev: [['electricMeter', '楼层总电表', 1.6]] },
  corridor: { name: '走廊', open: true, finish: 'corridor', per: 0, dev: [['camera', '走廊摄像机', 2.6]] }
}

/** strips of a tower floor round its core (n, s run the full width, w and e lie between them) */
export const TOWER_USES = {
  lobby: { name: '大堂', s: ['lobby'], w: ['lounge'], e: ['cafe'], n: ['security', 'store', 'mail'] },
  office: { name: '办公', s: ['office'], w: ['office'], e: ['pantry'], n: ['meeting', 'manager', 'meeting'] },
  studio: { name: '研发', s: ['office'], w: ['pantry'], e: ['office'], n: ['proto', 'boardroom'] },
  meeting: { name: '会议中心', s: ['boardroom', 'boardroom'], w: ['lounge'], e: ['pantry'], n: ['meeting', 'meeting', 'meeting'] },
  executive: { name: '管理层', s: ['manager', 'boardroom', 'manager'], w: ['lounge'], e: ['office'], n: ['manager', 'meeting', 'manager'] },
  data: { name: '数据中心', s: ['server'], w: ['lounge'], e: ['office'], n: ['control', 'ups'] },
  expo: { name: '企业展厅', s: ['expo'], w: ['expo'], e: ['cafe'], n: ['boardroom', 'meeting'] },
  welfare: { name: '员工活动', s: ['gym'], w: ['games'], e: ['cafe'], n: ['reading', 'games'] },
  dining: { name: '员工餐厅', s: ['dining'], w: ['dining'], e: ['dining'], n: ['kitchen', 'privateDining'] }
}

/** rooms along a central corridor: `n` beside the core, `s` over the whole length (both repeat) */
export const BAR_USES = {
  lobby: { name: '大堂与展示', n: ['security', 'meeting'], s: ['lounge', 'lobby', 'expo'] },
  lab: { name: '实验室', n: ['lab', 'store', 'clean'], s: ['lab', 'clean', 'lab', 'office'] },
  proto: { name: '样机与测试', n: ['proto', 'server'], s: ['proto', 'office', 'proto', 'meeting'] },
  office: { name: '研发办公', n: ['meeting', 'manager'], s: ['office', 'office', 'pantry', 'office'] },
  service: { name: '公共服务', n: ['laundry', 'store'], s: ['lounge', 'lobby', 'gym', 'reading'] },
  flats: { name: '公寓', n: ['flat'], s: ['flat'], bay: 5.4 }
}

const all = (type, name, x0, z0, x1, z1, extra) => ({ type, name, at: [x0, z0, x1, z1], ...extra })
/** free plans: room rectangles as fractions of the plate (0..1, z 1 = front) */
export const HALL_USES = {
  dining: { name: '就餐大厅', rooms: [all('kitchen', '后厨', 0, 0, 1, 0.3, { door: 's' }), all('dining', '就餐区', 0, 0.3, 1, 1)] },
  dining2: { name: '二层餐厅', rooms: [all('privateDining', '包间 1', 0, 0, 0.25, 0.34, { door: 's' }), all('privateDining', '包间 2', 0.25, 0, 0.5, 0.34, { door: 's' }), all('cafe', '咖啡吧', 0.5, 0, 1, 0.34), all('dining', '就餐区', 0, 0.34, 1, 1)] },
  utility: { name: '动力站', rooms: [all('compressor', '空压机房', 0, 0, 0.36, 1), all('chiller', '制冷机房', 0.36, 0, 0.76, 1), all('power', '配电室', 0.76, 0, 1, 0.55, { door: 'w' }), all('control', '值班室', 0.76, 0.55, 1, 1, { door: 'w' })] },
  warehouse: { name: '原材料库', rooms: [all('racking', '货架区', 0, 0, 0.84, 0.62), all('receiving', '收发货区', 0, 0.62, 0.84, 1), all('office', '仓管办公', 0.84, 0, 1, 0.5, { closed: true, door: 'w' }), all('store', '备件间', 0.84, 0.5, 1, 1, { door: 'w' })] },
  plantOffice: { name: '车间办公', rooms: [all('office', '计划与工艺', 0, 0, 0.5, 1), all('corridor', '走廊', 0.5, 0, 0.62, 1), all('meeting', '早会室', 0.62, 0, 1, 0.52, { door: 'w' }), all('pantry', '茶水间', 0.62, 0.52, 1, 1)] },
  plantControl: { name: '生产监控中心', rooms: [all('control', '监控大厅', 0, 0, 0.74, 1, { door: 'e' }), all('manager', '值班经理室', 0.74, 0, 1, 0.5, { door: 's' }), all('pantry', '休息角', 0.74, 0.5, 1, 1)] }
}
