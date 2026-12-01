import { useEffect, useLayoutEffect, useRef } from 'react'

export type ShortcutMap = Record<string, (e: KeyboardEvent) => void>

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

/** "mod+z" "mod+shift+z" "?" などのキー操作。mod は Ctrl（Mac は ⌘）。修飾キーなしのものは入力中は無視する */
export function keyOf(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>): string {
  const parts: string[] = []
  if (e.ctrlKey || e.metaKey) parts.push('mod')
  if (e.altKey) parts.push('alt')
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase()
  if (e.shiftKey && (parts.length || k.length > 1)) parts.push('shift')
  parts.push(k)
  return parts.join('+')
}

export function useShortcuts(map: ShortcutMap, enabled = true) {
  const ref = useRef(map)
  useLayoutEffect(() => {
    ref.current = map
  })
  useEffect(() => {
    if (!enabled) return
    const on = (e: KeyboardEvent) => {
      if (e.isComposing) return
      const k = keyOf(e)
      const fn = ref.current[k]
      if (!fn) return
      if (!k.startsWith('mod+') && !k.startsWith('alt+') && isTyping(e.target)) return
      e.preventDefault()
      fn(e)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [enabled])
}

export const SHORTCUT_HELP: [string, string][] = [
  ['Ctrl＋Z（⌘Z）', '元に戻す'],
  ['Ctrl＋Shift＋Z / Ctrl＋Y', 'やり直す'],
  ['Ctrl＋S（⌘S）', 'すぐに保存'],
  ['Ctrl＋Enter', '明細を1行追加'],
  ['Ctrl＋P（⌘P）', '印刷・PDFで保存'],
  ['Alt＋N', '新しい請求書'],
  ['/', '一覧の検索欄へ'],
  ['?', 'このキー操作の一覧'],
]
