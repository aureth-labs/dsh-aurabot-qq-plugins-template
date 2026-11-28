import { Schema, type Ctx } from '@aurabot/plugin-api'

export const name = 'bv-parse'
const template = '点击播放喵：https://www.bilibili.com/blackboard/webplayer/mbplayer.html?bvid={{BV}}&p=1&autoplay=true'

export const config = Schema.object({
  registerCommands: Schema.boolean().default(false).title('开启 /bv 指令'),
  middlewareEnabled: Schema.boolean().default(true).title('开启消息链接解析'),
  template: Schema.string().default(template).title('回复模板（{{BV}} 为视频号）'),
})

const videoId = /\b(BV[0-9A-Za-z]{10})\b/
const short = /(?:^|[^a-z0-9./_-])(?:https?:\/\/)?(?:www\.)?(b23\.tv|bili(?:22|23|33|2233)\.cn)\/([a-z0-9]+)/i

export async function resolveVideo(text: string, request = fetch): Promise<string | undefined> {
  const direct = videoId.exec(text)?.[1]
  if (direct) return direct
  const match = short.exec(text)
  if (!match) return
  let url = new URL('https://' + match[1] + '/' + match[2])
  const signal = AbortSignal.timeout(5000)
  for (let i = 0; i < 4; i++) {
    const response = await request(url, { redirect: 'manual', signal })
    await response.body?.cancel()
    const location = response.headers.get('location')
    if (response.status < 300 || response.status >= 400 || !location) return
    url = new URL(location, url)
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !/^(?:(?:www\.|m\.)?bilibili\.com|(?:www\.)?(?:b23\.tv|bili(?:22|23|33|2233)\.cn))$/i.test(url.hostname)) return
    const id = videoId.exec(url.pathname)?.[1]
    if (id) return id
  }
}

export function apply(ctx: Ctx, settings: { registerCommands: boolean; middlewareEnabled: boolean; template: string }) {
  const lookup = (text: string) => resolveVideo(text).catch(() => undefined)
  const reply = (id: string) => (settings.template || template).replaceAll('{{BV}}', id)
  if (settings.middlewareEnabled) ctx.middleware(async (session, next) => {
    const id = await lookup(String(session.content || ''))
    if (!id) return next()
    await session.send(reply(id))
  }, { name, before: 'llm' })
  if (settings.registerCommands) ctx.command('bv <id:string>').description('解析 BV 号或 B 站短链')
    .action(async ({ session }, value) => {
      const id = await lookup(String(value || ''))
      await session.send(id ? reply(id) : '请输入 BV 号或有效的 B 站短链')
    })
}
