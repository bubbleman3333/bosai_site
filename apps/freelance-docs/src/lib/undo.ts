/**
 * 元に戻す・やり直すの履歴。短い間隔で続いた同じ項目の変更は1回分にまとめる。
 */
export interface UndoState<T> {
  past: T[]
  present: T
  future: T[]
  lastAt: number
  lastKey?: string
}

export const UNDO_LIMIT = 100
export const MERGE_MS = 1000

export const initUndo = <T>(v: T): UndoState<T> => ({ past: [], present: v, future: [], lastAt: 0 })

export function pushUndo<T>(s: UndoState<T>, next: T, opt: { now: number; key?: string; mergeMs?: number; limit?: number }): UndoState<T> {
  if (Object.is(next, s.present)) return s
  const merge = opt.key !== undefined && opt.key === s.lastKey && opt.now - s.lastAt < (opt.mergeMs ?? MERGE_MS) && s.past.length > 0
  const past = merge ? s.past : [...s.past, s.present].slice(-(opt.limit ?? UNDO_LIMIT))
  return { past, present: next, future: [], lastAt: opt.now, lastKey: opt.key }
}

export function undo<T>(s: UndoState<T>): UndoState<T> {
  if (!s.past.length) return s
  return { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], lastAt: 0 }
}

export function redo<T>(s: UndoState<T>): UndoState<T> {
  if (!s.future.length) return s
  return { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), lastAt: 0 }
}

/** 外から値を差し替える（読み込み直しなど）。履歴は消す */
export const resetUndo = <T>(v: T): UndoState<T> => initUndo(v)
