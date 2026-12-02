import { defineTool, Schema, type Ctx, type Target } from '@aurabot/plugin-api'
import { $ } from 'minato'

declare module 'minato' {
  interface Tables {
    reminder: { id: number; text: string; done: boolean; parentId: number }
  }
}

declare module '@aurabot/plugin-api' {
  interface IdentityRecord { reminderZone: string; reminderHour: number }
}

export function extendReminders(ctx: Ctx) {
  const db = ctx.database!
  db.extend('reminder', {
    id: 'unsigned', text: 'string', done: 'boolean', parentId: 'unsigned',
  }, { primary: 'id', autoInc: true, indexes: ['done'] })
}

export function extendIdentity(ctx: Ctx) {
  const model = ctx.model!
  model.extend('user', { reminderZone: 'string' })
  model.extend('channel', { reminderHour: 'integer' })
}

export async function queryExample(ctx: Ctx) {
  const db = ctx.database!
  const first = await db.create('reminder', { text: '喝水', done: false })
  const next = await db.create('reminder', { text: '补充水杯', done: false, parentId: first.id })
  const visible = await db.get('reminder', {
    id: { $gt: 0, $in: [first.id, next.id] }, text: { $regex: /水/ },
  }, ['id', 'text'])

  const page = await db.select('reminder').where({ done: false })
    .orderBy('id', 'desc').limit(5).offset(0).execute()
  const total = await db.select('reminder').execute(row => $.count(row.id))

  const pairs = await db.join({ child: 'reminder', parent: 'reminder' },
    ({ child, parent }) => $.eq(child.parentId, parent.id)).execute()

  await db.withTransaction(async tx => {
    await tx.set('reminder', { id: first.id }, { done: true })
    await tx.upsert('reminder', [{ id: next.id, text: '装满水杯' }])
  })
  await db.remove('reminder', { id: first.id, done: true })
  return { visible, page, total, pairs }
}

export function registerCountdown(ctx: Ctx) {
  ctx.tools.define(defineTool({
    name: 'reminder_minutes_to_seconds',
    description: '把提醒间隔从分钟换算成秒',
    args: Schema.object({ minutes: Schema.natural().required() }),
    run({ minutes }) { return minutes * 60 },
  }))
}

export function registerAdminCheck(ctx: Ctx) {
  ctx.command('reminder-admin').action(async ({ session }) => {
    if (session.authority < 4) return session.send('需要管理员权限。')
    await session.send('可以管理提醒。')
  })
}

export async function recordDelivery(ctx: Ctx, target: Target, text: string, day: string) {
  const saved = await ctx.chatLog.append(target, 'bot', text)
  if (!saved) throw Error('提醒流水未写入')
  return await ctx.chatLog.read(target, day)
}

export function checkReminderSource(ctx: Ctx, url: URL) {
  ctx.setInterval(async () => {
    if (!ctx.http) return
    const response = await ctx.http.fetch(url, { method: 'HEAD' })
    if (!response.ok) ctx.logger.warn('提醒服务响应 ' + response.status)
  }, 60_000)
}
