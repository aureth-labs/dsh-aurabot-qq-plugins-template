import React from 'react'
import styles from './panel.css'

interface Rule {
  pattern: string
  reply: string
  match: 'contains' | 'regex'
  alsoToModel: boolean
}

declare function call(
  path: '/rules',
): Promise<{ rules?: { pattern?: string; error?: string | null }[] }>
declare function call(
  path: '/draft',
  body: { instruction: string; existing: Rule | null },
): Promise<{ ok: true; rule: Rule } | { ok: false; message?: string }>
declare function call(
  path: '/test',
  body: { text: string; rules: Rule[] },
): Promise<{ matched?: Rule }>

interface PanelProps {
  settings: { enabled?: boolean; rules?: Rule[] }
  draftSettings?: { enabled?: boolean; rules?: Rule[] }
  save(patch: Record<string, unknown>): Promise<unknown>
  toast(message: string, kind?: string): void
}

interface MatchOption {
  value: Rule['match']
  label: string
}

const MATCH_OPTIONS: MatchOption[] = [
  { value: 'contains', label: '包含' },
  { value: 'regex', label: '正则' },
]

function normalizeRules(rules: Rule[] | undefined): Rule[] {
  return (rules || []).map(function (rule) {
    return {
      pattern: String((rule && rule.pattern) || ''),
      reply: String((rule && rule.reply) || ''),
      match: rule && rule.match === 'regex' ? 'regex' : 'contains',
      alsoToModel: Boolean(rule && rule.alsoToModel),
    }
  })
}

export default function AutoReplyPanel(props: PanelProps) {
  const example =
    '只有整条消息是四或五位数字时才回复对应的论坛链接。例如 12120 回复 https://forum.example.org/t/topic/12120/，我今天花了12120 不触发。'
  const [instruction, setInstruction] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(0)
  const [editing, setEditing] = React.useState<number | null>(null)
  const [busy, setBusy] = React.useState(false)
  async function generate() {
    if (!instruction.trim() || busy) return
    setBusy(true)
    try {
      const existing = editing === null ? null : rules[editing]
      const result = await call('/draft', { instruction, existing })
      if (!result.ok) throw Error(result.message || '生成失败')
      setRules((current: Rule[]) =>
        existing
          ? current.map((r) => (r === existing ? result.rule : r))
          : [...current, result.rule],
      )
      setEditing(null)
      setPage(0)
      setSearch('')
      setInstruction('')
      props.toast('已添加草稿，核对后点击保存')
    } catch (e) {
      props.toast(e instanceof Error ? e.message : '生成失败', 'err')
    } finally {
      setBusy(false)
    }
  }
  const toast = props.toast
  const initial = props.draftSettings || props.settings || {}

  const [rules, setRules] = React.useState(() => normalizeRules(initial.rules))
  const savedRules = JSON.stringify(initial.rules || [])
  React.useEffect(() => {
    setRules(normalizeRules(initial.rules))
    setEditing(null)
  }, [savedRules])
  const [probe, setProbe] = React.useState('')
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  function refreshErrors() {
    call('/rules')
      .then(function (result) {
        const map: Record<string, string> = {}
        const list: Array<{ pattern?: string; error?: string | null }> =
          (result && result.rules) || []
        for (const item of list) {
          if (item && item.error && item.pattern)
            map[item.pattern] = String(item.error)
        }
        setErrors(map)
      })
      .catch(function () {
        setErrors({})
      })
  }

  React.useEffect(function () {
    refreshErrors()
  }, [])

  function patchRule(index: number, patch: Partial<Rule>) {
    const next = rules.map(function (rule, at) {
      if (at !== index) return rule
      return Object.assign({}, rule, patch)
    })
    setRules(next)
  }

  function addRule() {
    setPage(0)
    setSearch('')
    setRules(
      rules.concat([
        { pattern: '', reply: '', match: 'contains', alsoToModel: false },
      ]),
    )
  }

  function removeRule(index: number) {
    setRules(
      rules.filter(function (_rule, at) {
        return at !== index
      }),
    )
  }

  function saveRules() {
    Promise.resolve(props.save({ rules: rules }))
      .then(function () {
        toast('已保存 ' + rules.length + ' 条规则')
        refreshErrors()
      })
      .catch(function (failure: Error) {
        toast(failure.message, 'err')
      })
  }

  function runProbe() {
    call('/test', { text: probe, rules })
      .then(function (result) {
        if (result && result.matched) {
          toast(
            '命中「' + result.matched.pattern + '」→ ' + result.matched.reply,
          )
          return
        }
        toast('没有规则命中')
      })
      .catch(function (failure: Error) {
        toast(failure.message, 'err')
      })
  }

  const shown = rules
    .map((rule, i) => ({ rule, i }))
    .reverse()
    .filter(({ rule }) =>
      (rule.pattern + ' ' + rule.reply)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
  const pageCount = Math.max(1, Math.ceil(shown.length / 10))
  const current = Math.min(page, pageCount - 1)
  const rows = !shown.length ? (
    <p className="ab-muted" role="status">
      {rules.length ? '没有找到匹配的规则' : '还没有规则'}
    </p>
  ) : (
    <div className="rule-scroll">
      <table className="ab-ruletable" aria-label="自动回复规则">
        <thead>
          <tr>
            {['匹配方式', '匹配内容', '回复内容', '继续交给模型', '操作'].map(
              (label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {shown.slice(current * 10, current * 10 + 10).map(({ rule, i }) => (
            <tr key={i}>
              <td>
                <ui.Select
                  value={rule.match}
                  options={MATCH_OPTIONS}
                  onChange={(match: Rule['match']) => patchRule(i, { match })}
                />
              </td>
              <td>
                <input
                  className="ab-input"
                  aria-label={'匹配内容 ' + (i + 1)}
                  value={rule.pattern}
                  onChange={(e: { target: HTMLInputElement }) =>
                    patchRule(i, { pattern: e.target.value })
                  }
                />
                {errors[rule.pattern] && (
                  <small role="alert">{errors[rule.pattern]}</small>
                )}
              </td>
              <td>
                <input
                  className="ab-input"
                  aria-label={'回复内容 ' + (i + 1)}
                  value={rule.reply}
                  onChange={(e: { target: HTMLInputElement }) =>
                    patchRule(i, { reply: e.target.value })
                  }
                />
              </td>
              <td>
                <input
                  type="checkbox"
                  aria-label={'继续交给模型 ' + (i + 1)}
                  checked={rule.alsoToModel}
                  onChange={(e: { target: HTMLInputElement }) =>
                    patchRule(i, { alsoToModel: e.target.checked })
                  }
                />
              </td>
              <td>
                <ui.Btn
                  small
                  disabled={busy}
                  onClick={() => {
                    setEditing(i)
                    setInstruction('')
                    document
                      .querySelector<HTMLTextAreaElement>(
                        '.ab-rule-composer textarea',
                      )
                      ?.focus()
                  }}
                >
                  AI 改
                </ui.Btn>
                <ui.Btn
                  small
                  disabled={busy}
                  onClick={() => {
                    setEditing(null)
                    removeRule(i)
                  }}
                >
                  删除
                </ui.Btn>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )

  return (
    <div className="ab-rule-panel">
      <style>{styles}</style>
      <ui.Card
        title="关键词自动回复"
        desc="命中规则就直接回，不消耗模型。多条同时命中时，优先使用先添加的规则。"
        right={
          <ui.Btn small onClick={saveRules}>
            保存规则表
          </ui.Btn>
        }
      >
        <form
          className="ab-rule-composer"
          onSubmit={(e) => {
            e.preventDefault()
            generate()
          }}
        >
          <ui.SchemaField
            field={{
              ...ui.schemaToField(
                ui.Schema.string()
                  .role('textarea', { rows: [2, 4] })
                  .title('用自然语言描述自动回复规则'),
                'instruction',
              ),
              placeholder:
                editing === null
                  ? '希望收到什么消息时，回复什么？'
                  : '希望怎样修改第 ' + (editing + 1) + ' 条规则？',
            }}
            value={instruction}
            onChange={setInstruction}
          />
          <button
            className="ab-btn primary"
            disabled={busy || !instruction.trim()}
            aria-describedby={!instruction.trim() ? 'ab-rule-help' : undefined}
            type="submit"
          >
            {busy ? '生成中…' : 'AI生成规则'}
          </button>
          {editing !== null && (
            <ui.Btn
              small
              disabled={busy}
              onClick={() => {
                setEditing(null)
                setInstruction('')
              }}
            >
              取消修改
            </ui.Btn>
          )}
        </form>
        {!instruction.trim() && (
          <p id="ab-rule-help" className="ab-muted ab-small">
            先写下触发条件和回复内容，或使用下方示例。
          </p>
        )}
        <button
          type="button"
          className="ab-rule-example"
          onClick={() => {
            setEditing(null)
            setInstruction(example)
          }}
        >
          使用示例 · 仅四至五位数字生成论坛链接
        </button>
      </ui.Card>
      <ui.Card title="试一下" desc="只跑匹配逻辑，不真的发消息。">
        <ui.Row label="测试文本">
          <div className="ab-flex rule-probe">
            <input
              className="ab-input"
              placeholder="输入一句话，看会被哪条规则接住"
              value={probe}
              onChange={function (event: { target: { value: string } }) {
                setProbe(event.target.value)
              }}
            />
            <ui.Btn small onClick={runProbe}>
              试一下
            </ui.Btn>
          </div>
        </ui.Row>
      </ui.Card>
      <ui.Card title="规则表">
        <div className="ab-flex rule-search">
          <input
            type="search"
            className="ab-input"
            aria-label="搜索规则"
            placeholder="搜索匹配内容或回复"
            value={search}
            onChange={(e: { target: HTMLInputElement }) => {
              setPage(0)
              setSearch(e.target.value)
            }}
          />
          <ui.Btn small onClick={addRule}>
            加一条
          </ui.Btn>
          <small>最新添加在前</small>
        </div>
        {rows}
        {pageCount > 1 && (
          <div className="ab-flex">
            <ui.Btn
              small
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              上一页
            </ui.Btn>
            <span>{current + 1 + ' / ' + pageCount}</span>
            <ui.Btn
              small
              disabled={current === pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              下一页
            </ui.Btn>
          </div>
        )}
      </ui.Card>
    </div>
  )
}
