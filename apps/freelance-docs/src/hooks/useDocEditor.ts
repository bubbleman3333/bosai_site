import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { makeRecord, putDoc, setStatus as setStatusInStore, type DocData } from '../lib/docs'
import type { DocKind, DocStatus } from '../lib/docKinds'
import type { DocRecord } from '../lib/store'
import { initUndo, pushUndo, redo as redoState, undo as undoState, type UndoState } from '../lib/undo'
import { replaceRoute } from './useHashRoute'
import { notify } from './useStore'

export const AUTOSAVE_MS = 400

/**
 * 書類の編集状態: 元に戻す・やり直す、自動保存（入力から0.4秒後）、状態の変更。
 * 新規の書類は、最初に内容を変えたときに保存して URL を #/doc/<id> に書き換える。
 */
export function useDocEditor<T extends DocData>(kind: DocKind, initialRecord: DocRecord | null, initialData: () => T) {
  const [h, setH] = useState<UndoState<T>>(() => initUndo(initialData()))
  const [rec, setRec] = useState<DocRecord | null>(initialRecord)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState('')
  const recRef = useRef(rec)
  const dataRef = useRef(h.present)
  const pristine = useRef(JSON.stringify(h.present))
  const dirty = useRef(false)
  useLayoutEffect(() => {
    dataRef.current = h.present
  }, [h.present])

  const save = useCallback((leaving = false): DocRecord | null => {
    dirty.current = false
    const base = recRef.current ?? makeRecord(kind, dataRef.current)
    const r = putDoc({ ...base, data: dataRef.current as unknown as Record<string, unknown> })
    if (!r.ok) {
      setError(r.error)
      return null
    }
    if (!recRef.current && !leaving) replaceRoute(`doc/${r.record.id}`)
    recRef.current = r.record
    setRec(r.record)
    setSavedAt(new Date())
    setError('')
    notify()
    return r.record
  }, [kind])

  useEffect(() => {
    if (JSON.stringify(h.present) === pristine.current) return
    pristine.current = '' // 一度変えたら、元の値に戻しても保存する
    dirty.current = true
    const t = window.setTimeout(() => save(), AUTOSAVE_MS)
    return () => window.clearTimeout(t)
  }, [h.present, save])

  // 画面を離れるときに、保存前の入力を書き込む
  useEffect(
    () => () => {
      if (dirty.current) save(true)
    },
    [save],
  )

  const update = useCallback((patch: Partial<T> | ((d: T) => T), key?: string) => {
    setH((s) => pushUndo(s, typeof patch === 'function' ? patch(s.present) : { ...s.present, ...patch }, { now: Date.now(), key }))
  }, [])

  const undo = useCallback(() => setH((s) => undoState(s)), [])
  const redo = useCallback(() => setH((s) => redoState(s)), [])

  /** 書類の属性（状態・メモ・送付）を変える */
  const patchRecord = useCallback(
    (patch: Partial<DocRecord>) => {
      const cur = dirty.current || !recRef.current ? save() : recRef.current
      if (!cur) return
      if (patch.status && Object.keys(patch).length === 1) {
        const r = setStatusInStore(cur.id, patch.status as DocStatus)
        if (r.ok) {
          recRef.current = r.record
          setRec(r.record)
          notify()
        }
        return
      }
      const r = putDoc({ ...cur, ...patch, data: dataRef.current as unknown as Record<string, unknown> })
      if (r.ok) {
        recRef.current = r.record
        setRec(r.record)
        notify()
      } else setError(r.error)
    },
    [save],
  )

  return {
    data: h.present,
    rec,
    update,
    undo,
    redo,
    canUndo: h.past.length > 0,
    canRedo: h.future.length > 0,
    save,
    savedAt,
    error,
    patchRecord,
    /** 保存済みでなければ保存して、レコードを返す */
    ensureSaved: () => recRef.current ?? save(),
  }
}
