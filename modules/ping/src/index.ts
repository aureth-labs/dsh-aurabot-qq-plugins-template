import { Schema, type Ctx } from '@aurabot/plugin-api'

export const name = 'ping'
export const usage = '在聊天中发送 `ping` 指令。收到 `pong` 表示机器人已能接收并回复当前会话的消息。指令前缀沿用宿主设置。'
export const config = Schema.object({})

export function apply(ctx: Ctx) {
  ctx.command('ping').description('检查机器人是否在线').action(({ session }) => session.send('pong'))
}
