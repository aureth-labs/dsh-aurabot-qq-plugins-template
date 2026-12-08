import test from 'node:test'
import assert from 'node:assert/strict'
import { name, config, apply, resolveVideoInfo, formatReply } from '../lib/index.js'

const TEMPLATE = '视频：https://www.bilibili.com/video/{{BV}}'

function boot(settings = {}) {
  const middlewares = []
  const commands = new Map()

  const ctx = {
    logger: { info() {}, warn() {}, error() {} },
    middleware: (fn, options) => {
      middlewares.push({ fn, options })
      return () => {}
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

  apply(ctx, { template: TEMPLATE, ...settings })
  return { middlewares, commands }
}

function fakeSession(content) {
  const sent = []
  const session = {
    content,
    userName: '小明',
    send: async (text) => sent.push(text),
  }
  return { session, sent }
}

test('导出的是 V2 插件入口', () => {
  assert.equal(name, 'bv-parse')
  assert.equal(config.type, 'object')
  assert.equal(typeof apply, 'function')
})

test('中间件命中 BV 号就回链接，不再往下传', async () => {
  const { middlewares } = boot()
  const { session, sent } = fakeSession('看这个 BV1xx411c7mD 笑死')
  let passedNext = false

  await middlewares[0].fn(session, async () => { passedNext = true })

  assert.equal(passedNext, false)
  assert.deepEqual(sent, ['视频：https://www.bilibili.com/video/BV1xx411c7mD'])
})

test('没有 BV 号就调 next() 交给下一段', async () => {
  const { middlewares } = boot()
  const { session, sent } = fakeSession('今天天气不错')
  let passedNext = false

  await middlewares[0].fn(session, async () => { passedNext = true })

  assert.equal(passedNext, true)
  assert.deepEqual(sent, [])
})

test('bv 指令自己校验格式', async () => {
  const { commands } = boot({ mode: '指令加中间件' })
  const handler = commands.get('bv <id:string>')

  const bad = fakeSession('')
  await handler({ session: bad.session }, '这不是BV号')
  assert.deepEqual(bad.sent, ['请输入 BV 号或有效的 B 站短链'])

  const good = fakeSession('')
  await handler({ session: good.session }, 'BV1xx411c7mD')
  assert.deepEqual(good.sent, ['视频：https://www.bilibili.com/video/BV1xx411c7mD'])
})

test('仅指令模式使用配置名称且不注册中间件', () => {
  const { middlewares, commands } = boot({ mode: '仅指令', command: '视频' })
  assert.equal(middlewares.length, 0)
  assert.deepEqual([...commands.keys()], ['视频 <id:string>'])
})

test('手机端分享短链默认关闭标题开关时仅输出链接，开启开关后保留【标题】', async () => {
  const input =
    '【“夹紧屁股” 助眠法引关注，医生：是渐进式肌肉放松，引导身体切换到适合休息的模式-哔哩哔哩】 https://b23.tv/GI0Uva6'
  const fakeFetch = async () => ({
    status: 302,
    headers: new Headers({ location: 'https://www.bilibili.com/video/BV1mFsw67Ecs/?p=1' }),
    body: { cancel: async () => {} },
  })
  const info = await resolveVideoInfo(input, fakeFetch)
  assert.deepEqual(info, {
    id: 'BV1mFsw67Ecs',
    title: '【“夹紧屁股” 助眠法引关注，医生：是渐进式肌肉放松，引导身体切换到适合休息的模式-哔哩哔哩】',
  })
  assert.equal(
    formatReply(info),
    'bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
  )
  assert.equal(
    formatReply(info, undefined, true),
    '【“夹紧屁股” 助眠法引关注，医生：是渐进式肌肉放松，引导身体切换到适合休息的模式-哔哩哔哩】 bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
  )
  assert.equal(
    formatReply(info, '播放：https://www.bilibili.com/video/{{BV}}', true),
    '【“夹紧屁股” 助眠法引关注，医生：是渐进式肌肉放松，引导身体切换到适合休息的模式-哔哩哔哩】 播放：https://www.bilibili.com/video/BV1mFsw67Ecs',
  )
  assert.equal(
    formatReply(info, '{{TITLE}}播放：https://www.bilibili.com/video/{{BV}}', false),
    '播放：https://www.bilibili.com/video/BV1mFsw67Ecs',
  )
  const compact = await resolveVideoInfo('【无空格标题-哔哩哔哩】https://b23.tv/GI0Uva6', fakeFetch)
  assert.deepEqual(compact, { id: 'BV1mFsw67Ecs', title: '【无空格标题-哔哩哔哩】' })
  const directWithTitle = await resolveVideoInfo('【测试直链标题-哔哩哔哩】 https://www.bilibili.com/video/BV1mFsw67Ecs')
  assert.deepEqual(directWithTitle, { id: 'BV1mFsw67Ecs', title: '【测试直链标题-哔哩哔哩】' })
})

test('直接出现 BV 号时不带标题，只返回播放器链接', async () => {
  const info = await resolveVideoInfo('BV1mFsw67Ecs')
  assert.deepEqual(info, { id: 'BV1mFsw67Ecs' })
  assert.equal(
    formatReply(info),
    'bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
  )
  assert.equal(
    formatReply(info, undefined, true),
    'bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
  )
})

test('包含 mbplayer 的链接直接跳过解析，防止机器人循环解析', async () => {
  const { middlewares } = boot({ template: '' })
  const samples = [
    'bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
    '【测试标题-哔哩哔哩】 https://www.bilibili.com/blackboard/webplayer/mbplayer.html?bvid=BV1mFsw67Ecs&p=1&autoplay=true',
    'MBPLAYER https://b23.tv/GI0Uva6',
  ]
  for (const text of samples) {
    const { session, sent } = fakeSession(text)
    let passedNext = false
    await middlewares[0].fn(session, async () => { passedNext = true })
    assert.equal(passedNext, true)
    assert.deepEqual(sent, [])
  }
})
