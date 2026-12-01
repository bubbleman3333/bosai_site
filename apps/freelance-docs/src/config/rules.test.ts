import { describe, expect, it } from 'vitest'
import * as rules from './rules'
import type { RuleMeta } from './rules'

const metas = Object.entries(rules).filter(([k]) => k.endsWith('_META')) as [string, RuleMeta][]

describe('rules.ts の整合性', () => {
  it('META が揃っている', () => expect(metas.length).toBe(8))
  it.each(metas)('%s: 出典・確認日・URL', (_k, m) => {
    expect(m.sources.length).toBeGreaterThan(0)
    expect(m.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    for (const s of m.sources) expect(s.url.startsWith('https://')).toBe(true)
  })
  it('フッターの出典一覧にすべての META が載っている', () => {
    const shown = new Set(rules.ALL_SOURCES.map((s) => s.meta))
    for (const [k, m] of metas) expect(shown.has(m), k).toBe(true)
  })
  it('年間上限の表が重ならない', () => {
    const [a, b] = rules.TRANSITIONAL_CAPS
    expect(b.to! < a.from).toBe(true)
  })
})
