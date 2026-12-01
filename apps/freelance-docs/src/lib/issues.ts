export type Severity = 'error' | 'warning' | 'info'

export interface Issue {
  /** 対応するフォーム項目名（画面でハイライトする） */
  field?: string
  severity: Severity
  message: string
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === 'error')
