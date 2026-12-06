import test from 'node:test'
import assert from 'node:assert/strict'
import { name, config, apply } from '../lib/index.js'

function boot() {
  const tools = []
  const routes = new Map()
  const commands = new Map()

  const ctx = {
    logger: { info() {}, warn() {}, error() {} },
    tool: (spec) => {
      tools.push(spec)
      return () => {}
    },
    server: {
      get: (path, handler) => {
        routes.set(path, handler)
        return () => {}
      },
      post: () => () => {},
    },
    command: (commandName) => {
      const command = {
        description: () => command,
        action: (handler) => {
          commands.set(commandName, handler)
          return command
        },
      }
      return command
    },
  }

  apply(ctx)
  return { tools, routes, commands }
}

test('导出的是 V2 插件入口', () => {
  assert.equal(name, 'ping')
  assert.equal(config.type, 'object')
  assert.equal(typeof apply, 'function')
})

test('ping 指令回 pong', async () => {
  const { commands } = boot()
  const sent = []
  await commands.get('ping')({ session: { send: async (text) => sent.push(text) } })
  assert.deepEqual(sent, ['pong'])
})
