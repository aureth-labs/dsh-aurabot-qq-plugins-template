import type { ComponentType, ReactNode } from 'react'

interface TextField {
  placeholder?: string
}
interface FieldBuilder {
  role(name: string, options: { rows: number[] }): FieldBuilder
  title(text: string): FieldBuilder
}
declare global {
  const ui: {
    Schema: { string(): FieldBuilder }
    schemaToField(schema: FieldBuilder, key: string): TextField
    SchemaField: ComponentType<{ field: TextField; value: string; onChange(value: string): void }>
    Select<T extends string>(props: {
      value: T
      options: { value: T; label: string }[]
      onChange(value: T): void
    }): React.ReactElement
    Card: ComponentType<{ title: string; desc?: string; right?: ReactNode; children?: ReactNode }>
    Btn: ComponentType<{
      disabled?: boolean
      small?: boolean
      kind?: string
      onClick(): void
      children: ReactNode
    }>
    Empty: ComponentType<{ icon: string; text: string }>
    Row: ComponentType<{ label: string; hint?: string; children: ReactNode }>
  }
}
