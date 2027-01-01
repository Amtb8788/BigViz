import test from 'node:test'
import assert from 'node:assert/strict'
import { AlarmHistory, wallTime } from '../src/twin/history.js'
import { MockAdapter } from '../src/twin/adapters/mock.js'
import { DeviceRegistry } from '../src/twin/devices.js'

// days run 06:00 -> 06:00, so 02:30 is late in the day
const PAST = { 2: [{ hour: 23.9, name: '噪声' }], 3: [{ hour: 7.5, name: '温度' }, { hour: 20, name: '温度' }, { hour: 2.5, name: '温度' }] }
const backfill = (day) => PAST[day] || []

test('backfill fills yesterday and only the past hours of today', () => {
  const a = new AlarmHistory({ day: 3, hour: 9, backfill })
  assert.equal(a.total, 1)
  assert.equal(a.today.hours[1], 1, '07:00 is the second slot')
  assert.equal(a.before.hours[17], 1, '23:00')
})

test('the small hours belong to the end of the day', () => {
  const a = new AlarmHistory({ day: 3, hour: 1, backfill })
  assert.equal(a.total, 2)
  a.sync(3, 4, true)
  assert.equal(a.total, 3)
  assert.equal(a.today.hours[20], 1)
})

test('the next day turns today into yesterday', () => {
  const a = new AlarmHistory({ day: 3, hour: 9, backfill })
  a.add(10.2, '电流')
  a.sync(4, 6)
  assert.equal(a.total, 0)
  assert.equal(a.before.hours[4], 1)
})

test('a timeline jump and a looping clock start over', () => {
  const a = new AlarmHistory({ day: 3, hour: 9, backfill })
  a.add(10, '电流')
  a.sync(3, 22, true)
  assert.deepEqual(a.ranking(), [{ name: '温度', n: 2 }])
  a.sync(1, 6)
  assert.equal(a.total, 0)
})

test('works without backfill and ranks by count', () => {
  const a = new AlarmHistory({ day: 1, hour: 6 })
  for (const n of ['乙', '甲', '甲']) a.add(24, n)
  assert.deepEqual(a.ranking(1), [{ name: '甲', n: 2 }])
  assert.equal(a.today.hours[18], 3)
})

test('mock backfill is repeatable and only names props that can alarm', () => {
  const reg = new DeviceRegistry()
  reg.add({ id: 'e1', type: 'envSensor' })
  const make = () => new MockAdapter({ devices: reg.all(), seed: 5 }).backfill(2)
  assert.deepEqual(make(), make())
  assert.ok(make().length > 0)
  const names = new Set(Object.values(reg.get('e1').props).filter((p) => p.warn != null || p.warnLow != null).map((p) => p.name))
  for (const a of make()) assert.ok(names.has(a.name), a.name)
})

test('a clock that falls back within the day starts over, daylight saving does not', () => {
  const a = new AlarmHistory({ day: 1, hour: 20 })
  a.add(20, '噪声')
  a.sync(1, 19)
  assert.equal(a.total, 1)
  a.sync(1, 8)
  assert.equal(a.total, 0)
})

test('wall clock days change at 06:00', () => {
  const late = wallTime(new Date(2026, 2, 1, 5, 59))
  const next = wallTime(new Date(2026, 2, 1, 6, 0))
  assert.equal(next.day, late.day + 1)
  assert.equal(wallTime(new Date(2026, 1, 28, 12, 0)).day, late.day)
  assert.equal(next.text, '3 月 1 日 06:00')
})
