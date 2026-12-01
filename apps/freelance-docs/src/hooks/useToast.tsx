import { useState } from 'react'

/** 小さなお知らせ（数秒で消える） */
export function useToast() {
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null)
  const show = (text: string, ok = true) => {
    setToast({ text, ok })
    window.setTimeout(() => setToast(null), 5000)
  }
  const node = toast ? (
    <p className={`msg msg--${toast.ok ? 'ok' : 'error'} toast`} role="status">
      {toast.text}
    </p>
  ) : null
  return { show, node }
}
