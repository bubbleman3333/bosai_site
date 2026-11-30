import { describe, expect, it } from 'vitest';
import { dict, LANGS, type Lang } from '../i18n';
import { SIGNS } from '../data/signs';
import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';
import { placeholders } from '../lib/template';

/** ネストしたオブジェクトのキーを "a.b.c" 形式で列挙する */
function keyPaths(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
}

function leaves(obj: unknown): unknown[] {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return [obj];
  return Object.values(obj).flatMap(leaves);
}

type SignEntry = { title: string; body?: string };
const signsOf = (l: Lang) => dict[l].signs as Record<string, SignEntry>;

describe('辞書（7 言語）', () => {
  it('7 言語ある', () => expect(LANGS).toHaveLength(7));
  const jaKeys = keyPaths(dict.ja).sort();

  it.each(LANGS)('%s のキー集合（ネスト含む）が ja と一致する', (lang) => {
    expect(keyPaths(dict[lang]).sort()).toEqual(jaKeys);
  });

  it('signs のキー集合が data/signs.ts の ID と一致し、46 件である', () => {
    const ids = SIGNS.map((s) => s.id);
    expect(ids).toHaveLength(46);
    expect(new Set(ids).size).toBe(46);
    for (const lang of LANGS) expect(Object.keys(dict[lang].signs).sort()).toEqual([...ids].sort());
  });

  it('allergens・pictograms のキー集合がデータと一致する', () => {
    for (const lang of LANGS) {
      expect(Object.keys(dict[lang].allergens).sort()).toEqual([...ALLERGEN_IDS].sort());
      expect(Object.keys(dict[lang].pictograms).sort()).toEqual([...PICTOGRAM_IDS].sort());
    }
  });

  it('空文字の値がない', () => {
    for (const lang of LANGS) {
      for (const v of leaves(dict[lang])) {
        if (typeof v === 'string') expect(v.trim(), `${lang}`).not.toBe('');
      }
    }
  });

  it('プレースホルダ集合が全言語で一致し、signs.ts の変数定義とも一致する', () => {
    for (const s of SIGNS) {
      const expected = (s.vars ?? []).map((v) => v.name).sort();
      for (const lang of LANGS) {
        const e = signsOf(lang)[s.id];
        const got = placeholders(`${e.title} ${e.body ?? ''}`);
        expect(got, `${lang}:${s.id}`).toEqual(expected);
      }
    }
  });

  it('viewer などの文言のプレースホルダも全言語で一致する', () => {
    for (const key of Object.keys(dict.ja.viewer)) {
      const expected = placeholders((dict.ja.viewer as Record<string, string>)[key]);
      for (const lang of LANGS) {
        expect(placeholders((dict[lang].viewer as Record<string, string>)[key]), `${lang}:${key}`).toEqual(expected);
      }
    }
  });

  it('body の有無が全言語で一致する', () => {
    for (const s of SIGNS) {
      const has = 'body' in signsOf('ja')[s.id];
      for (const lang of LANGS) expect('body' in signsOf(lang)[s.id], `${lang}:${s.id}`).toBe(has);
    }
  });

  it('zh-Hans と zh-Hant の signs が丸写しではない（一致は 5 割以下）', () => {
    const ids = SIGNS.map((s) => s.id);
    const same = ids.filter((id) => signsOf('zh-Hans')[id].title === signsOf('zh-Hant')[id].title).length;
    expect(same / ids.length).toBeLessThanOrEqual(0.5);
  });

  it('meta.reviewed は ja だけ true（他は要ネイティブ確認）', () => {
    for (const lang of LANGS) expect(dict[lang].meta.reviewed).toBe(lang === 'ja');
    for (const lang of LANGS) expect(dict[lang].meta.lang).toBe(lang);
  });
});
