import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/core/errors';
import { cacheKey, parseParams } from '../src/core/params';
import { templateIds } from '../src/core/templates';

const ids = templateIds();
const parse = (q: Record<string, string>) => parseParams(q, ids);
function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof ApiError ? e.code : 'other';
  }
  return undefined;
}

describe('パラメータ', () => {
  it('検証エラー', () => {
    expect(code(() => parse({}))).toBe('title_required');
    expect(code(() => parse({ title: '   ' }))).toBe('title_required');
    expect(code(() => parse({ title: 'あ'.repeat(201) }))).toBe('param_too_long');
    expect(code(() => parse({ title: 'a', accent: 'zzz' }))).toBe('invalid_param');
    expect(code(() => parse({ title: 'a', template: 'nope' }))).toBe('unknown_template');
    expect(code(() => parse({ title: 'a', size: 'huge' }))).toBe('invalid_param');
    expect(code(() => parse({ title: 'a', scale: '3' }))).toBe('invalid_param');
    expect(code(() => parse({ title: 'a', tag: 'a,b,c,d' }))).toBe('invalid_param');
    expect(code(() => parse({ title: '1\n2\n3\n4\n5' }))).toBe('invalid_param');
    expect(code(() => parse({ title: 'a', site: 'x'.repeat(41) }))).toBe('param_too_long');
  });

  it('200 文字ちょうどは OK（書記素単位）', () => {
    expect(parse({ title: 'あ'.repeat(200) }).title.length).toBe(200);
    expect(parse({ title: '👨‍👩‍👧'.repeat(199) + 'あ' }).title).toBeTruthy();
  });

  it('accent=fff は ffffff に展開', () => {
    expect(parse({ title: 'a', accent: 'FFF' }).accent).toBe('ffffff');
    expect(parse({ title: 'a', accent: '#39FF14' }).accent).toBe('39ff14');
  });

  it('パラメータ順が違っても同じキャッシュキー', async () => {
    const a = parse(Object.fromEntries(new URLSearchParams('title=テスト&site=abc&theme=dark&tag=x,y')));
    const b = parse(Object.fromEntries(new URLSearchParams('tag=x,y&theme=dark&site=abc&title=テスト')));
    expect(await cacheKey(a, 1, true)).toBe(await cacheKey(b, 1, true));
  });

  it('全角/半角空白・NFD 入力も正規化後に一致', async () => {
    const nfc = 'ガイド　入門  です';
    const nfd = 'ガイド 入門 です'.normalize('NFD');
    const a = parse({ title: nfc });
    const b = parse({ title: nfd });
    expect(a.title).toBe('ガイド 入門 です');
    expect(await cacheKey(a, 1, true)).toBe(await cacheKey(b, 1, true));
  });

  it('透かし有無・テンプレバージョンでキーが変わる', async () => {
    const p = parse({ title: 'a' });
    expect(await cacheKey(p, 1, true)).not.toBe(await cacheKey(p, 1, false));
    expect(await cacheKey(p, 1, true)).not.toBe(await cacheKey(p, 2, true));
  });
});
