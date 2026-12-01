import { useEffect, useRef, type ReactNode } from 'react'

/** モーダルの <dialog>。Esc と「閉じる」で閉じる */
export function Dialog({ open, onClose, title, children, id }: { open: boolean; onClose: () => void; title: string; children: ReactNode; id: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="dialog no-print" aria-labelledby={`${id}-title`} onClose={onClose} onCancel={onClose}>
      <div className="dialog__head">
        <h2 id={`${id}-title`}>{title}</h2>
        <button type="button" className="btn btn--ghost btn--small" onClick={onClose} aria-label="閉じる">
          ×
        </button>
      </div>
      {open && children}
    </dialog>
  )
}
