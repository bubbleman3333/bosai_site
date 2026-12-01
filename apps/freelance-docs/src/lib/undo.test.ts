import { describe, expect, it } from 'vitest'
import { initUndo, pushUndo, redo, resetUndo, undo } from './undo'

describe('元に戻す・やり直す', () => {
  it('戻してやり直す', () => {
    let s = initUndo('a')
    s = pushUndo(s, 'b', { now: 0, key: 'x' })
    s = pushUndo(s, 'c', { now: 5000, key: 'x' })
    expect(s.past).toEqual(['a', 'b'])
    s = undo(s)
    expect(s.present).toBe('b')
    s = undo(s)
    expect(s.present).toBe('a')
    expect(undo(s)).toBe(s)
    s = redo(s)
    expect(s.present).toBe('b')
    s = redo(s)
    expect(s.present).toBe('c')
    expect(redo(s)).toBe(s)
  })
  it('同じ項目への続けての入力は1回にまとめる', () => {
    let s = initUndo('')
    s = pushUndo(s, 'あ', { now: 1000, key: 'name' })
    s = pushUndo(s, 'あい', { now: 1300, key: 'name' })
    s = pushUndo(s, 'あいう', { now: 1600, key: 'name' })
    expect(s.past).toEqual([''])
    s = pushUndo(s, 'あいうX', { now: 1700, key: 'other' })
    expect(s.past).toEqual(['', 'あいう'])
    expect(undo(undo(s)).present).toBe('')
  })
  it('新しい変更でやり直しの履歴は消え、同じ値なら何もしない', () => {
    let s = pushUndo(initUndo(1), 2, { now: 0 })
    s = undo(s)
    s = pushUndo(s, 3, { now: 10 })
    expect(s.future).toEqual([])
    expect(pushUndo(s, 3, { now: 20 })).toBe(s)
  })
  it('上限を超えると古いものから消える', () => {
    let s = initUndo(0)
    for (let i = 1; i <= 5; i++) s = pushUndo(s, i, { now: i * 10_000, limit: 3 })
    expect(s.past).toEqual([2, 3, 4])
    expect(resetUndo(9)).toEqual(initUndo(9))
  })
})
