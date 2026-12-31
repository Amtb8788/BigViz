import test from 'node:test'
import assert from 'node:assert/strict'
import { WsAdapter } from '../src/twin/adapters/ws.js'

class FakeSocket {
  static made = []
  constructor() { FakeSocket.made.push(this); setTimeout(() => this.onopen?.(), 0) }
  send() {}
  close() { this.onclose?.() }
}

test('close() during the reconnect wait stays closed', async () => {
  FakeSocket.made = []
  const a = new WsAdapter({ url: 'ws://test', WebSocket: FakeSocket })
  a.backoff = 5
  await a.connect()
  a.backoff = 5
  FakeSocket.made[0].onclose() // server drops the line: a retry is now scheduled
  a.close()
  await new Promise((r) => setTimeout(r, 40))
  assert.equal(FakeSocket.made.length, 1)
  assert.equal(a.status, 'closed')
})

test('a dropped connection is retried', async () => {
  FakeSocket.made = []
  const a = new WsAdapter({ url: 'ws://test', WebSocket: FakeSocket })
  await a.connect()
  a.backoff = 5
  FakeSocket.made[0].onclose()
  await new Promise((r) => setTimeout(r, 40))
  assert.equal(FakeSocket.made.length, 2)
  a.close()
})
