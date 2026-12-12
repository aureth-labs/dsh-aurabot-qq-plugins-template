import { Schema, type Ctx, type Session } from 'aurabot'

export const name = 'auto-reply'
export const toolNames = ['auto_reply_check']
export const toolSummary = '检查一段文字是否命中自动回复规则，只读且不会发送消息。'
export const usage =
  '添加关键词和回复内容，测试匹配结果后保存。命中规则时机器人直接回复；需要模型继续处理时，开启对应规则的选项。'

export interface Rule {
  pattern: string
  reply: string
  match: 'contains' | 'regex'
  alsoToModel: boolean
}

export interface Config {
  rules: Rule[]
}

export const config = Schema.object({
  rules: Schema.array(
    Schema.object({
      pattern: Schema.string().required().description('要匹配的内容；match=regex 时按正则解释'),
      reply: Schema.string().required().description('回什么，{user} 换成发言人的昵称'),
      match: Schema.union(['contains', 'regex']).default('contains').description('匹配方式'),
      alsoToModel: Schema.boolean().default(false).description('回过之后还让模型看一眼'),
    }),
  )
    .default([])
    .hidden()
    .description('规则表；从上往下第一条命中的生效'),
})

interface CompiledRule {
  pattern: string
  reply: string
  match: 'contains' | 'regex'
  alsoToModel: boolean
  error: string
  test(text: string): boolean
  render(session: Session, text: string): string
}

interface RuleState {
  rules: CompiledRule[]
  broken: CompiledRule[]
}

function compileRule(rule: Rule): CompiledRule | null {
  const pattern = String(rule?.pattern || '').trim()
  if (!pattern) return null

  const reply = String(rule?.reply || '')
  const match: 'contains' | 'regex' = rule?.match === 'regex' ? 'regex' : 'contains'

  let extract = (_text: string): string => pattern
  let test = (text: string): boolean => text.includes(pattern)
  let error = ''

  if (match === 'regex') {
    try {
      const re = new RegExp(pattern)
      test = (text: string): boolean => re.test(text)
      extract = (text) => re.exec(text)?.[0] || ''
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure)
      test = (): boolean => false
    }
  }

  return {
    pattern,
    reply,
    match,
    alsoToModel: rule?.alsoToModel === true,
    error,
    test,
    render: (session: Session, text: string): string =>
      reply.replace(/\{user\}|\{match\}/g, (key) =>
        key === '{match}' ? extract(text) : session.userName || '有人',
      ),
  }
}

function compileAll(input: Config): RuleState {
  const rules: CompiledRule[] = []
  for (const rule of input.rules || []) {
    const compiled = compileRule(rule)
    if (compiled) rules.push(compiled)
  }
  return {
    rules,
    broken: rules.filter((rule) => rule.error),
  }
}

function settingsOf(ctx: Ctx, fallback: Config): Config {
  const read = ctx.config
  if (!read || typeof read !== 'object') return fallback
  return {
    rules: Array.isArray(read.rules) ? (read.rules as Rule[]) : [],
  }
}

function reportBroken(ctx: Ctx, state: RuleState) {
  if (!state.broken.length) return
  const patterns = state.broken.map((rule) => rule.pattern).join(' | ')
  ctx.logger.warn('[auto-reply] 有 ' + state.broken.length + ' 条正则写错，已跳过：' + patterns)
}

export function apply(ctx: Ctx, config: Config) {
  // config 是全局保存事件。只更新本插件的派生数据，所有注册保留一份。
  const initial = settingsOf(ctx, config)
  let snapshot = JSON.stringify(initial.rules)
  let state = compileAll(initial)
  reportBroken(ctx, state)

  ctx.on?.('config', () => {
    const next = settingsOf(ctx, config)
    const key = JSON.stringify(next.rules)
    if (key === snapshot) return
    state = compileAll(next)
    snapshot = key
    reportBroken(ctx, state)
    ctx.logger.info('[auto-reply] 配置变了，现在 ' + state.rules.length + ' 条规则')
  })

  const match = (text: string): CompiledRule | undefined =>
    state.rules.find((rule) => rule.test(text))

  // 模型工具与中间件共用匹配器。禁止泄露规则、回复内容或执行实际发送。
  ctx.tool(({ target, session }) => {
    const permitted = () => target?.type === 'private' && (session?.authority ?? 0) >= 4
    if (!permitted()) return []
    return {
      name: 'auto_reply_check',
      description: '仅检查输入是否命中自动回复规则。不会发送消息或修改规则。',
      properties: { text: { type: 'string', description: '要测试的文字，最多 500 字' } },
      required: ['text'],
      execute({ text }) {
        if (!permitted()) return { ok: false, message: '需要管理员私聊。' }
        if (typeof text !== 'string' || !text.trim() || text.length > 500)
          return { ok: false, message: '请输入 1 至 500 字。' }
        const hit = Boolean(match(text.trim()))
        return { ok: true, hit, message: hit ? '已命中规则。' : '未命中规则。' }
      },
    }
  })

  ctx.middleware(
    async (session, next) => {
      const text = String(session.content || '').trim()
      if (!text) return next()

      const hit = match(text)
      if (!hit) return next()

      await session.send(hit.render(session, text))

      if (!hit.alsoToModel) return
      return next()
    },
    { name: 'auto-reply', before: 'llm' },
  )

  ctx.server.get('/rules', () => ({
    ok: true,
    rules: state.rules.map((rule) => ({
      pattern: rule.pattern,
      reply: rule.reply,
      match: rule.match,
      alsoToModel: rule.alsoToModel,
      error: rule.error || null,
    })),
  }))

  ctx.server.post('/draft', async (request) => {
    const { instruction, existing } = await ctx.server.body(request)
    if (typeof instruction !== 'string' || !instruction.trim() || instruction.length > 2000)
      return { ok: false, message: '请用 1–2000 字描述规则' }
    try {
      const json = await ctx.llm.generate({
        text: existing
          ? JSON.stringify({ 原规则: existing, 修改要求: instruction.trim() }).slice(0, 6000)
          : instruction.trim(),
        maxTokens: 480,
        temperature: 0,
        system:
          '为关键词自动回复生成一条 JSON 规则，仅输出对象，字段 match（contains 或 regex）、pattern、reply。严格区分整条匹配与包含。回复中 {match} 表示命中文字，{user} 表示发言人。示例：若整条消息是四或五位数字，pattern 为 ^[0-9]{4,5}$，reply 为 https://forum.example.org/t/topic/{match}/。',
      })
      const r = JSON.parse(json.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, ''))
      if (
        !['contains', 'regex'].includes(r.match) ||
        typeof r.pattern !== 'string' ||
        !r.pattern.trim() ||
        r.pattern.length > 512 ||
        typeof r.reply !== 'string' ||
        !r.reply.trim()
      )
        throw Error('规则缺少匹配内容或回复')
      const rule: Rule = {
        pattern: r.pattern,
        reply: r.reply,
        match: r.match,
        alsoToModel: existing?.alsoToModel === true,
      }
      const compiled = compileRule(rule)
      if (!compiled || compiled.error) throw Error('正则表达式无效')
      return { ok: true, rule }
    } catch (error) {
      return {
        ok: false,
        message: '未生成规则：' + (error instanceof Error ? error.message : '请重试'),
      }
    }
  })

  ctx.server.post('/test', async (request) => {
    const body = await ctx.server.body(request)
    const text = String(body.text || '').trim()
    if (!text) return { ok: false, message: '给我一段话再试' }

    const candidates = Array.isArray(body.rules)
      ? compileAll({ rules: body.rules }).rules
      : state.rules
    const hit = candidates.find((rule) => rule.test(text))
    if (!hit) return { ok: true, matched: null }

    return {
      ok: true,
      matched: {
        pattern: hit.pattern,
        reply: hit.render({ userName: '小明' } as Session, text),
      },
    }
  })

  ctx.logger.info('[auto-reply] 已启动，' + state.rules.length + ' 条规则')
}
