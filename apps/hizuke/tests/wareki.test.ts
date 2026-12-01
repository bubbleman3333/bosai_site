import { describe, expect, it } from 'vitest';
import { ERAS, fromWareki, parseWarekiText, toWareki, yearToWareki, yearWarekiLabel } from '../src/lib/wareki.ts';
import { fromISO, toISO } from '../src/lib/date.ts';

const w = (iso: string) => toWareki(fromISO(iso)!)?.text;

describe('和暦: 日付 → 和暦（改元日）', () => {
  it('改元の前日と当日', () => {
    expect(w('1912-07-29')).toBe('明治45年7月29日');
    expect(w('1912-07-30')).toBe('大正元年7月30日');
    expect(w('1926-12-24')).toBe('大正15年12月24日');
    expect(w('1926-12-25')).toBe('昭和元年12月25日');
    expect(w('1989-01-07')).toBe('昭和64年1月7日');
    expect(w('1989-01-08')).toBe('平成元年1月8日');
    expect(w('2019-04-30')).toBe('平成31年4月30日');
    expect(w('2019-05-01')).toBe('令和元年5月1日');
    expect(w('2026-12-01')).toBe('令和8年12月1日');
  });
  it('明治元年（1868 年）と、それより前', () => {
    expect(w('1868-01-25')).toBe('明治元年1月25日');
    expect(w('1868-01-01')).toBe('明治元年1月1日');
    expect(w('1867-12-31')).toBeUndefined();
    expect(toWareki(fromISO('2026-12-01')!)?.short).toBe('R8.12.1');
  });
  it('西暦年 → 和暦年（改元の年は 2 つ）', () => {
    expect(yearWarekiLabel(1989)).toBe('昭和64年／平成元年');
    expect(yearWarekiLabel(2019)).toBe('平成31年／令和元年');
    expect(yearWarekiLabel(1926)).toBe('大正15年／昭和元年');
    expect(yearWarekiLabel(1912)).toBe('明治45年／大正元年');
    expect(yearWarekiLabel(2000)).toBe('平成12年');
    expect(yearWarekiLabel(2026)).toBe('令和8年');
    expect(yearWarekiLabel(1868)).toBe('明治元年');
    expect(yearWarekiLabel(1800)).toBe('—');
    const y2019 = yearToWareki(2019);
    expect(y2019[0].to).toBe('4月30日まで');
    expect(y2019[1].from).toBe('5月1日から');
  });
});

describe('和暦 → 西暦', () => {
  it('年だけ', () => {
    expect(fromWareki('令和', 8)).toEqual({ ok: true, y: 2026, warning: undefined });
    expect(fromWareki('平成', 1)).toMatchObject({ ok: true, y: 1989 });
    expect(fromWareki('昭和', 64)).toMatchObject({ ok: true, y: 1989 });
    expect(fromWareki('S', 50)).toMatchObject({ ok: true, y: 1975 });
    expect(fromWareki('明治', 1)).toMatchObject({ ok: true, y: 1868 });
    expect(fromWareki('大正', 15)).toMatchObject({ ok: true, y: 1926 });
  });
  it('存在しない年（平成32年・昭和65年）は警告つき', () => {
    const r = fromWareki('平成', 32);
    expect(r).toMatchObject({ ok: true, y: 2020 });
    expect(r.ok && r.warning).toContain('令和2年');
    expect(fromWareki('昭和', 65).ok && (fromWareki('昭和', 65) as { warning?: string }).warning).toContain('平成2年');
  });
  it('改元日をまたぐ日付は警告', () => {
    expect(fromWareki('昭和', 64, 1, 7)).toMatchObject({ ok: true, y: 1989, warning: undefined });
    const r = fromWareki('昭和', 64, 1, 8);
    expect(r.ok && r.warning).toContain('平成元年1月8日');
    const r2 = fromWareki('令和', 1, 4, 30);
    expect(r2.ok && r2.warning).toContain('平成31年4月30日');
    expect(fromWareki('令和', 1, 5, 1)).toMatchObject({ ok: true, warning: undefined });
  });
  it('エラー', () => {
    expect(fromWareki('慶応', 3).ok).toBe(false);
    expect(fromWareki('令和', 0).ok).toBe(false);
    expect(fromWareki('令和', 8, 2, 29).ok).toBe(false);
    expect(fromWareki('令和', 10, 2, 29)).toMatchObject({ ok: true, y: 2028 });
  });
  it('文字列の読み取り', () => {
    expect(parseWarekiText('令和6年4月1日')).toEqual({ era: '令和', year: 6, m: 4, d: 1 });
    expect(parseWarekiText('R6.4.1')).toEqual({ era: '令和', year: 6, m: 4, d: 1 });
    expect(parseWarekiText('ｈ３１／４／３０')).toEqual({ era: '平成', year: 31, m: 4, d: 30 });
    expect(parseWarekiText('平成元年')).toEqual({ era: '平成', year: 1, m: undefined, d: undefined });
    expect(parseWarekiText('昭64')).toEqual({ era: '昭和', year: 64, m: undefined, d: undefined });
    expect(parseWarekiText('2024年4月1日')).toMatchObject({ year: 2024, m: 4, d: 1, western: true });
    expect(parseWarekiText('ほげ')).toBeNull();
  });
  it('元号の一覧', () => {
    expect(ERAS.map((e) => `${e.name}${e.startISO}`)).toEqual(['明治1868-01-25', '大正1912-07-30', '昭和1926-12-25', '平成1989-01-08', '令和2019-05-01']);
    for (const e of ERAS) expect(toISO(e.start)).toBe(e.startISO);
  });
});
