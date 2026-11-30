import { describe, expect, it } from 'vitest';
import { lineShareUrl, shareText, typeUrl, xShareUrl } from '../src/lib/share';
import { TYPE_MAP } from '../src/data/types';

const type = TYPE_MAP['go-say'];

describe('share', () => {
  it('タイプ URL は ?me=1 なし、ベースパスに対応', () => {
    expect(typeUrl('https://example.com', '/', 'go-say')).toBe('https://example.com/t/go-say/');
    expect(typeUrl('https://example.com/', '/shindan/', 'go-say')).toBe('https://example.com/shindan/t/go-say/');
  });

  it('本人用・訪問者用の本文', () => {
    expect(shareText(type, { go: 42, say: 33, dig: 17, buy: 8 })).toBe(
      'わたしの推し活タイプは【実況インコ】でした！ 通う42%・叫ぶ33%・掘る17%・積む8%',
    );
    expect(shareText(type, null)).toBe('【実況インコ】ってこんな人。あなたはどのいきもの？');
  });

  it('X の URL に text・url・hashtags がエンコードされて入る', () => {
    const pageUrl = typeUrl('https://example.com', '/', 'go-say');
    const text = shareText(type, { go: 42, say: 33, dig: 17, buy: 8 });
    const u = new URL(xShareUrl(text, pageUrl));
    expect(u.origin + u.pathname).toBe('https://twitter.com/intent/tweet');
    expect(u.searchParams.get('text')).toBe(text);
    expect(u.searchParams.get('url')).toBe(pageUrl);
    expect(u.searchParams.get('hashtags')).toBe('推し活いきもの診断');
    const raw = xShareUrl(text, pageUrl);
    expect(raw).not.toContain('me=1');
    expect(raw).not.toMatch(/[ 【】！]/u);
    expect(raw).toContain('%25'); // % がエンコードされている
  });

  it('LINE の URL も正しくエンコード', () => {
    const pageUrl = 'https://example.com/t/go-say/';
    const raw = lineShareUrl(pageUrl);
    expect(raw).toBe('https://social-plugins.line.me/lineit/share?url=https%3A%2F%2Fexample.com%2Ft%2Fgo-say%2F');
    expect(new URL(raw).searchParams.get('url')).toBe(pageUrl);
    expect(raw).not.toContain('me=1');
  });
});
