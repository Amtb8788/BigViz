import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gapFor, liftOf, floorOnRay, boxHit } from '../src/indoor/explode.js'
import { levelsOf, roofOf } from '../src/indoor/levels.js'

const rig = { W: 33, D: 24, levels: { n: 24, ground: 6, fh: 4 } }
const indoor = { layout: 'tower', uses: (i, n) => (i === 0 ? 'lobby' : i === n - 1 ? 'executive' : 'office') }
const levels = levelsOf(rig, indoor)

test('floors stand on each other without gaps or overlaps', () => {
  assert.equal(levels.length, 24)
  levels.slice(1).forEach((l, i) => assert.ok(Math.abs(l.y - levels[i].y - levels[i].h) < 1e-6, `floor ${i + 2}`))
  const top = levels.at(-1)
  assert.ok(roofOf(levels) >= top.y + top.h - 1e-6)
})

test('a lifted stack grows by a limited amount, whatever its height', () => {
  for (const n of [2, 5, 12, 26, 60]) {
    assert.ok(gapFor(n) >= 1.6 && gapFor(n) <= 4.2, `${n} floors`)
    assert.equal(liftOf(n, n, 0), 0)
    assert.ok(liftOf(n, n, 1) > liftOf(n - 1, n, 1))
  }
})

test('a level ray finds the floor it is aimed at, also in the gap above it', () => {
  const at = (y) => floorOnRay({ o: [100, y, 0], d: [-1, 0, 0] }, levels, rig.W, rig.D, 1)
  levels.forEach((l, i) => {
    const y = l.y + liftOf(i, levels.length, 1)
    assert.equal(at(y + l.h / 2), i)
    if (i < levels.length - 1) assert.equal(at(y + l.h - 0.3 + gapFor(levels.length) / 2), i)
  })
  assert.equal(at(1000), -1)
})

test('boxes behind the ray are not hit', () => {
  assert.equal(boxHit({ o: [10, 0, 0], d: [1, 0, 0] }, [-1, -1, -1], [1, 1, 1]), null)
  assert.equal(boxHit({ o: [10, 0, 0], d: [-1, 0, 0] }, [-1, -1, -1], [1, 1, 1]), 9)
})
