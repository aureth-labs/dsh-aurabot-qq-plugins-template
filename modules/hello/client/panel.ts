declare const React: any
declare const h: any
declare const ui: any
declare const call: (path: string, body?: any) => Promise<any>

interface PanelProps {
  running?: boolean
  toast(message: string, kind?: string): void
}

export default function HelloPanel({ running = true, toast }: PanelProps) {
  const [greeting, setGreeting] = React.useState(null)
  React.useEffect(() => {
    if (!running) return
    let active = true
    call('/info').then(result => {
      if (!active) return
      if (result.ok === false) throw Error(result.message)
      setGreeting(result.greeting || '（空）')
    }).catch(error => { if (active) toast(error.message, 'err') })
    return () => { active = false }
  }, [running])

  return h(ui.Card, { title: '运行中的问候语' }, running
    ? h(ui.Row, { label: '问候语' }, greeting ?? '读取中…')
    : '启用后可查看机器人实际使用的问候语。')
}
