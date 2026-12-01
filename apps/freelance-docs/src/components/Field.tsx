import type { ReactNode } from 'react'
import type { Issue } from '../lib/issues'

/** 項目のラベル・補足・形式エラー・制度上の指摘をまとめて描画する */
export function Field(props: {
  name: string
  label: string
  required?: boolean
  hint?: ReactNode
  formatError?: string
  issues?: Issue[]
  children: ReactNode
}) {
  const own = (props.issues ?? []).filter((i) => i.field === props.name && i.severity !== 'info')
  const sev = own.some((i) => i.severity === 'error') ? 'error' : own.length ? 'warning' : undefined
  return (
    <div className={`field${sev ? ` field--${sev}` : ''}`} id={`f-${props.name}`}>
      <label htmlFor={props.name}>
        {props.label}
        {props.required && <span className="req">必須</span>}
      </label>
      {props.children}
      {props.hint && <p className="hint">{props.hint}</p>}
      {props.formatError && <p className="msg msg--error">{props.formatError}</p>}
    </div>
  )
}
