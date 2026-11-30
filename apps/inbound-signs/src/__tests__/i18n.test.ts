import { describe, expect, it } from 'vitest';
import { allergenName, isLang, pictogramName, signText } from '../i18n';

describe('i18n ヘルパー', () => {
  it('signText / allergenName / pictogramName', () => {
    expect(signText('en', 'no-shoes')).toEqual({ title: 'Please remove your shoes', body: 'No shoes beyond this point.' });
    expect(allergenName('zh-Hant', 'egg')).toBe('雞蛋');
    expect(pictogramName('ko', 'pork')).toBe('돼지고기 사용');
  });

  it('未知の ID は ID をそのまま返す', () => {
    expect(allergenName('en', 'unknown')).toBe('unknown');
    expect(pictogramName('en', 'unknown')).toBe('unknown');
  });

  it('isLang', () => {
    expect(isLang('zh-Hant')).toBe(true);
    expect(isLang('zh')).toBe(false);
    expect(isLang(1)).toBe(false);
  });
});
