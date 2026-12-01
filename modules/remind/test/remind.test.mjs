import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

test('到时将提醒发送到原群', async () => {
  let handler, timer
  const sent = []
  const ctx = {
    command: () => ({ description: () => ({ action: fn => { handler = fn } }) }),
    setTimeout: (ms, fn) => { assert.equal(ms, 60000); timer = fn },
    bots: { get: () => ({ status: 'online', sendMessage: (...args) => sent.push(args) }) },
  }
  apply(ctx)
  await handler({ session: { target: { platform: 'sandbox', botId: 'demo', type: 'group', id: 'group' }, send() {} } }, 1, '喝水')
  await timer()
  assert.deepEqual(sent, [['group', '喝水']])
})
