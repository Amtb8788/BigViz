import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Scope } from '../src/core/scope.js'
import { releaseTree } from '../src/render/release.js'

test('scope removes listeners and timers on dispose', async () => {
  const s = new Scope()
  const t = new EventTarget()
  const hits = { event: 0, tick: 0, late: 0 }
  s.on(t, 'ping', () => hits.event++)
  s.every(5, () => hits.tick++)
  s.after(15, () => hits.late++)
  t.dispatchEvent(new Event('ping'))
  s.dispose()
  t.dispatchEvent(new Event('ping'))
  await new Promise((r) => setTimeout(r, 40))
  assert.deepEqual(hits, { event: 1, tick: 0, late: 0 })
})

test('scope runs cleanups newest first, once, and survives a failing one', (t) => {
  t.mock.method(console, 'warn', () => {})
  const s = new Scope()
  const order = []
  s.add(() => order.push('a'))
  s.add(() => { throw new Error('boom') })
  s.add(() => order.push('c'))
  s.dispose()
  s.dispose()
  assert.deepEqual(order, ['c', 'a'])
  s.add(() => order.push('late'))
  assert.deepEqual(order, ['c', 'a', 'late'])
})

test('releaseTree disposes shared resources exactly once', () => {
  const count = new Map()
  const watch = (o, k) => { o.addEventListener('dispose', () => count.set(k, (count.get(k) || 0) + 1)); return o }
  const map = watch(new THREE.Texture(), 'map')
  const mat = watch(new THREE.MeshStandardMaterial({ map }), 'mat')
  const geo = watch(new THREE.BoxGeometry(), 'geo')
  const root = new THREE.Group()
  root.add(new THREE.Mesh(geo, mat), new THREE.Mesh(geo, [mat, mat]))
  releaseTree(root)
  assert.deepEqual(Object.fromEntries(count), { map: 1, mat: 1, geo: 1 })
})
