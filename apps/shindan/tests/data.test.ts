import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../src/data/questions';
import { TYPES, TYPE_MAP } from '../src/data/types';
import { ELEMENT_KEYS } from '../src/data/elements';

describe('questions', () => {
  it('12 問・各 4 択・成分は 4 種が 1 つずつ', () => {
    expect(QUESTIONS).toHaveLength(12);
    QUESTIONS.forEach((q, i) => {
      expect(q.no).toBe(i + 1);
      expect(q.choices).toHaveLength(4);
      expect(q.choices.map((c) => c.el).sort()).toEqual([...ELEMENT_KEYS].sort());
      expect(q.text).not.toBe('');
      q.choices.forEach((c) => expect(c.text.trim()).not.toBe(''));
    });
  });
});

describe('types', () => {
  it('12 タイプで id は main-sub の全組み合わせ、重複なし', () => {
    expect(TYPES).toHaveLength(12);
    const expected = ELEMENT_KEYS.flatMap((m) => ELEMENT_KEYS.filter((s) => s !== m).map((s) => `${m}-${s}`)).sort();
    const ids = TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(12);
    expect([...ids].sort()).toEqual(expected);
    TYPES.forEach((t) => expect(t.id).toBe(`${t.main}-${t.sub}`));
  });

  it('best は鏡タイプ、spark は実在し自分・best と別。aruaru と affiliate は 3 件。空文字なし', () => {
    for (const t of TYPES) {
      expect(t.best).toBe(`${t.sub}-${t.main}`);
      expect(TYPE_MAP[t.spark]).toBeDefined();
      expect(t.spark).not.toBe(t.id);
      expect(t.spark).not.toBe(t.best);
      expect(t.aruaru).toHaveLength(3);
      expect(t.affiliate).toHaveLength(3);
      for (const [k, v] of Object.entries(t)) {
        const vals = Array.isArray(v) ? v : [v];
        vals.forEach((s) => expect(String(s).trim(), `${t.id}.${k}`).not.toBe(''));
      }
    }
  });
});
