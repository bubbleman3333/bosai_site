import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch, type DefaultValues, type FieldValues, type Resolver } from 'react-hook-form'
import type { ZodType } from 'zod'
import { clearDraft, loadDraft, saveDraft } from '../lib/storage'

/**
 * react-hook-form + zod（形式チェック）+ localStorage 下書き（入力から500ms後に保存）。
 * 制度上の漏れは zod ではなく各ページの check 関数で判定する。
 */
export function useDraftForm<T extends FieldValues>(key: string, schema: ZodType<T>, empty: () => T) {
  const form = useForm<T>({
    defaultValues: loadDraft<T>(key, empty()) as DefaultValues<T>,
    resolver: zodResolver(schema as never) as unknown as Resolver<T>,
    mode: 'onChange',
  })
  const values = useWatch({ control: form.control }) as T
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const id = window.setTimeout(() => {
      if (saveDraft(key, values)) setSavedAt(new Date())
    }, 500)
    return () => window.clearTimeout(id)
  }, [key, values])

  const resetDraft = () => {
    clearDraft(key)
    form.reset(empty())
    setSavedAt(null)
  }

  return { form, values, savedAt, resetDraft }
}
