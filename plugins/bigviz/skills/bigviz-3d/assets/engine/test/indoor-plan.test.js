import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planLevel, wallsOf, doorOf, placeAt, seatsOf, walkway, SKIN } from '../src/indoor/plan.js'
import { ROOMS, TOWER_USES, BAR_USES, HALL_USES } from '../src/indoor/uses.js'

const SIZES = { tower: [[33, 24], [27, 18], [24, 18], [30, 24], [24, 27], [24, 25.5]], bar: [[36, 15], [39.6, 13]], hall: [[32, 22], [30, 13], [56, 18], [20, 12]] }
const USES = { tower: TOWER_USES, bar: BAR_USES, hall: HALL_USES }
const cases = Object.entries(SIZES).flatMap(([layout, sizes]) => sizes.flatMap(([W, D]) => Object.keys(USES[layout]).map((use) => ({ layout, use, W, D, floor: 3 }))))
const id = (c) => `${c.layout}/${c.use} ${c.W}x${c.D}`

test('rooms stay on the plate and never overlap', () => {
  for (const c of cases) {
    const p = planLevel(c)
    const list = [...p.rooms, ...(p.corridor?.rects || [])]
    for (const r of list) {
      assert.ok(r.w > 0.9 && r.d > 0.9, `${id(c)} ${r.key} ${r.w.toFixed(2)}x${r.d.toFixed(2)}`)
      assert.ok(Math.abs(r.x) + r.w / 2 <= c.W / 2 - SKIN + 0.01 && Math.abs(r.z) + r.d / 2 <= c.D / 2 - SKIN + 0.01, `${id(c)} ${r.key} leaves the plate`)
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)
      const oz = Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2)
      assert.ok(ox < 0.02 || oz < 0.02, `${id(c)} ${a.key} overlaps ${b.key}`)
    }
  }
})

test('the rooms and corridors cover the whole plate', () => {
  for (const c of cases) {
    const p = planLevel(c)
    for (let x = -c.W / 2 + 0.6; x < c.W / 2 - 0.5; x += 0.7) for (let z = -c.D / 2 + 0.6; z < c.D / 2 - 0.5; z += 0.7) assert.ok(placeAt(p, x, z), `${id(c)} hole at ${x.toFixed(1)}, ${z.toFixed(1)}`)
    assert.equal(placeAt(p, c.W, 0), null)
  }
})

test('every closed room has a door onto open floor, and no wall blocks it', () => {
  for (const c of cases) {
    const p = planLevel(c)
    const walls = wallsOf(p)
    for (const r of p.rooms) {
      if (r.open || ROOMS[r.type].still) continue
      const d = doorOf(p, r)
      assert.ok(d, `${id(c)} ${r.key} ${r.name} has no door`)
      assert.ok(!walls.some((w) => w.axis === d.axis && Math.abs(w.at - d.at) < 0.05 && w.a < d.u - 0.1 && w.b > d.u + 0.1), `${id(c)} ${r.key} door is walled up`)
    }
  }
})

test('walls are not built twice', () => {
  for (const c of cases) {
    const walls = wallsOf(planLevel(c))
    for (let i = 0; i < walls.length; i++) for (let j = i + 1; j < walls.length; j++) {
      const a = walls[i], b = walls[j]
      if (a.axis !== b.axis || Math.abs(a.at - b.at) > 0.05) continue
      assert.ok(Math.min(a.b, b.b) - Math.max(a.a, b.a) < 0.03, `${id(c)} double wall at ${a.at.toFixed(2)}`)
    }
  }
})

test('room keys and names are unique, numbers carry the floor', () => {
  for (const c of cases) {
    const p = planLevel(c)
    assert.equal(new Set(p.rooms.map((r) => r.key)).size, p.rooms.length, id(c))
    assert.equal(new Set(p.rooms.map((r) => r.name)).size, p.rooms.length, `${id(c)} ${p.rooms.map((r) => r.name)}`)
    for (const r of p.rooms) if (r.no) assert.match(r.no, /^4\d\d$/)
  }
})

test('seats and walkways', () => {
  const p = planLevel({ W: 24, D: 27, use: 'office' })
  assert.ok(seatsOf(p.rooms.find((r) => r.type === 'office')) > 10)
  assert.equal(seatsOf(p.rooms.find((r) => r.type === 'stairs')), 0)
  const way = walkway(p)
  assert.deepEqual(way[0], way.at(-1))
  for (const [x, z] of way) assert.equal(placeAt(p, x, z).key, 'corridor')
  assert.equal(walkway(planLevel({ layout: 'hall', use: 'dining', W: 32, D: 22 })), null)
})

test('impossible requests are refused with a reason', () => {
  const ask = (o) => () => planLevel({ layout: 'tower', use: 'office', W: 30, D: 24, ...o })
  assert.throws(ask({ layout: 'ring' }), /unknown floor layout "ring".*tower/)
  assert.throws(ask({ use: 'ofice' }), /no use "ofice".*office/)
  assert.throws(ask({ layout: 'bar', use: 'data' }), /"bar" has no use "data"/)
  assert.throws(ask({ W: 14, D: 14 }), /14 x 14 m is too small/)
  assert.throws(ask({ W: undefined }), /too small/)
})
