import { Schema, type Ctx, type Target } from '@aurabot/plugin-api'

export const name = 'remind'
export const config = Schema.object({})

export function apply(ctx: Ctx) {
  ctx.command('remind <minutes:number> <text:text>')
    .description('在当前会话设置提醒')
    .action(async ({ session }, minutes, text) => {
      const delay = Number(minutes)
      if (!Number.isFinite(delay) || delay <= 0 || delay > 1440 || !text?.trim()) {
        return session.send('请填写 0 到 1440 之间的正数分钟和提醒内容。')
      }
      const target: Target = session.target
      ctx.setTimeout(async () => {
        const bot = ctx.bots.get(target.botId, target.platform)
        if (bot?.status !== 'online') return
        if (target.type === 'private') await bot.sendPrivateMessage(target.id, text)
        else await bot.sendMessage(target.id, text)
      }, delay * 60_000)
      return session.send('已设置提醒。')
    })
}
