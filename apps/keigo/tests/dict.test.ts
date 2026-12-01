import { describe, expect, it } from 'vitest';
import { CATS, DICT, byCat, entryText, norm, search } from '../src/data/dict.ts';
import { checkText } from '../src/lib/check.ts';

describe('辞書データの形式', () => {
  it('id は重複せず、分類・見出し・読み・説明がそろっている', () => {
    expect(new Set(DICT.map((e) => e.id)).size).toBe(DICT.length);
    for (const e of DICT) {
      expect(CATS.map((c) => c.id), e.id).toContain(e.cat);
      expect(e.word.trim(), e.id).not.toBe('');
      expect(e.yomi, e.id).toMatch(/^[ぁ-んー・]+$/);
      expect(e.note.length, e.id).toBeGreaterThan(10);
      expect(e.note, e.id).toMatch(/。$/);
    }
  });

  it('分類ごとに十分な数がある（動詞 35・言い換え 35・呼び方 18・間違い 35 以上）', () => {
    expect(byCat('doushi').length).toBeGreaterThanOrEqual(35);
    expect(byCat('business').length).toBeGreaterThanOrEqual(35);
    expect(byCat('yobikata').length).toBeGreaterThanOrEqual(18);
    expect(byCat('machigai').length).toBeGreaterThanOrEqual(35);
  });

  it('動詞の敬語は丁寧語と、尊敬語か謙譲語の少なくとも一方がある', () => {
    for (const e of byCat('doushi')) {
      expect(e.teinei, e.id).toBeTruthy();
      expect(e.sonkei || e.kenjou, e.id).toBeTruthy();
    }
  });

  it('言い換え・間違いには言い換え候補があり、間違いには種類と誤った例文・直した例文がある', () => {
    for (const e of [...byCat('business'), ...byCat('machigai')]) expect(e.better?.length, e.id).toBeGreaterThan(0);
    for (const e of byCat('machigai')) {
      expect(e.kind, e.id).toBeTruthy();
      expect(e.ng, e.id).toBeTruthy();
      expect(e.ex, e.id).toBeTruthy();
      expect(e.ng, e.id).not.toBe(e.ex);
    }
  });

  it('間違いの例文は文章チェックで見つかり、直した例文では誤り（warn）が出ない', () => {
    for (const e of byCat('machigai')) {
      expect(checkText(e.ng!).length, `${e.id}: ${e.ng}`).toBeGreaterThan(0);
      expect(checkText(e.ex!).filter((f) => f.level === 'warn'), `${e.id}: ${e.ex}`).toEqual([]);
    }
  });

  it('正しい形として載せている例文（動詞・言い換え・呼び方）では、チェックで何も見つからない', () => {
    for (const e of DICT.filter((x) => x.cat !== 'machigai' && x.ex)) {
      expect(checkText(e.ex!).map((f) => `${f.rule}:${f.text}`), `${e.id}: ${e.ex}`).toEqual([]);
    }
  });

  it('検索: ひらがな・カタカナ・言い換え後の言葉でも見つかり、見出しの一致が先に来る', () => {
    expect(search('りょうかい')[0].id).toBe('b-ryoukai');
    expect(search('承知').map((e) => e.id)).toContain('b-ryoukai');
    expect(search('ミル').some((e) => e.id === 'd-miru')).toBe(true);
    expect(search('拝見').some((e) => e.id === 'd-miru')).toBe(true);
    expect(search('二重敬語', 'machigai').length).toBeGreaterThanOrEqual(8);
    expect(search('', 'yobikata')).toEqual(byCat('yobikata'));
    expect(search('ぜったいに無い言葉')).toEqual([]);
    expect(norm('　ハイ ケン！')).toBe('はいけん');
  });

  it('コピー用の文に見出しと言い換えが入る', () => {
    const t = entryText(DICT.find((e) => e.id === 'd-iu')!);
    expect(t).toContain('尊敬語: おっしゃる');
    expect(entryText(DICT.find((e) => e.id === 'm-ossharareru')!)).toMatch(/^× おっしゃられる\n○ おっしゃる/);
  });
});
