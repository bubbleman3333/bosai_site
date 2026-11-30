import type { ReactNode } from 'react'

/** 操作結果のお知らせ（読み上げ対象） */
export function Notice({ kind = 'info', children, onClose }: { kind?: 'info' | 'ok' | 'error'; children: ReactNode; onClose?: () => void }) {
  return (
    <div className={`notice notice--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <div>{children}</div>
      {onClose && (
        <button type="button" className="btn btn--ghost btn--small" onClick={onClose} aria-label="お知らせを閉じる">
          閉じる
        </button>
      )}
    </div>
  )
}
