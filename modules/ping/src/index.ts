import { Schema, type Ctx } from '@aurabot/plugin-api'

export const name = 'ping'
export const config = Schema.object({})

export function apply(ctx: Ctx) {
  ctx.command('ping').description('检查机器人是否在线').action(({ session }) => session.send('pong'))
}
