/** react-hook-form の errors から項目の形式エラー文を取り出す */
export function fieldError(errors: Record<string, unknown>, name: string): string | undefined {
  const e = errors[name] as { message?: string } | undefined
  return e?.message
}
