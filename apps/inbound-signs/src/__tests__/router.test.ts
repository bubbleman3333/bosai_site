import { describe, expect, it } from 'vitest';
import { parseHash } from '../router';
import { pickLang } from '../i18n/langs';

describe('parseHash', () => {
  it.each(['', '#', '#/'])('%j → 作成（掲示物タブ）', (h) => {
    expect(parseHash(h)).toEqual({ type: 'editor', tab: 'signs' });
  });

  it('#/menu → メニュータブ、#/shop → 店舗情報タブ', () => {
    expect(parseHash('#/menu')).toEqual({ type: 'editor', tab: 'menu' });
    expect(parseHash('#/shop')).toEqual({ type: 'editor', tab: 'shop' });
  });

  it('#m=abc → 閲覧、言語未指定', () => {
    expect(parseHash('#m=abc')).toEqual({ type: 'viewer', payload: 'abc', lang: null });
  });

  it('&l= で言語指定。未知の言語は無視', () => {
    expect(parseHash('#m=abc&l=ko')).toEqual({ type: 'viewer', payload: 'abc', lang: 'ko' });
    expect(parseHash('#m=abc&l=xx')).toEqual({ type: 'viewer', payload: 'abc', lang: null });
  });

  it('payload の + を空白に化けさせない', () => {
    expect(parseHash('#m=a+b$c-d')).toEqual({ type: 'viewer', payload: 'a+b$c-d', lang: null });
  });
});

describe('pickLang（閲覧ページの初期言語）', () => {
  it.each([
    [['zh-TW'], 'zh-Hant'],
    [['zh-HK'], 'zh-Hant'],
    [['zh-Hant-TW'], 'zh-Hant'],
    [['zh-CN'], 'zh-Hans'],
    [['fr-FR', 'en-US'], 'en'],
    [['ko-KR'], 'ko'],
    [['ja-JP'], 'ja'],
    [['th-TH'], 'th'],
    [['vi'], 'vi'],
    [[], 'en'],
  ])('%j → %s', (langs, expected) => {
    expect(pickLang(langs)).toBe(expected);
  });
});
