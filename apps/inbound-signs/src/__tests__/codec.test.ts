import { describe, expect, it } from 'vitest';
import LZString from 'lz-string';
import { decodeMenu, encodeMenu } from '../lib/codec';
import type { Menu, MenuItem } from '../lib/menu';
import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';

export const item = (over: Partial<MenuItem> = {}): MenuItem => ({
  ja: '醤油ラーメン',
  romaji: 'Shoyu Ramen',
  en: 'Soy Sauce Ramen',
  price: 900,
  allergens: ['wheat', 'egg', 'soybean'],
  pictograms: ['pork'],
  category: -1,
  ...over,
});

const menuOf = (over: Partial<Menu> = {}): Menu => ({ shop: 'x', shopEn: '', categories: [], items: [], fx: null, ...over });

function roundTrip(menu: Menu): Menu {
  const r = decodeMenu(encodeMenu(menu));
  if (!r.ok) throw new Error(`decode failed: ${r.reason}`);
  return r.menu;
}

const wire = (data: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(data));

/**
 * 第1弾（v1）のコードで作った実際のペイロード。印刷済みの QR を守るため、この文字列は今後も復元できなければならない。
 * 中身: 居酒屋さくら / 醤油ラーメン(900, 小麦・卵・大豆・豚肉, 豚肉) / 日本酒(価格なし, アルコール) / 全部入り(0, 全 29 アレルゲン, 全 8 ピクトグラム)
 */
const V1_FIXTURE =
  'NoRgNARIojqEqJjSOoVQZDyDISIYKQJIC8CGBrHATxwAIBlfAVwCcd1hgJASxME6bQS4ZAfhkEOGQZ4Z0IyACwD2hSiQBKOALYBTAHb8yo8jkoBjWZJkL0ATgAMBsAA49IAEx6A7ADYwIALphGgU9NANOYx+AOQCWI+QBnQUolfFl0AFpwYwAWZ0ZAC0VAC4TAU0VAKIZ+LLBjAFYAZlsTawNzcAtc3MdqoA';

describe('v1 ペイロードの互換', () => {
  it('第1弾の固定ペイロードが復元できる', () => {
    const r = decodeMenu(V1_FIXTURE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.part).toBeNull();
    expect(r.menu.shop).toBe('居酒屋さくら');
    expect(r.menu.categories).toEqual([]);
    expect(r.menu.fx).toBeNull();
    expect(r.menu.items).toHaveLength(3);
    expect(r.menu.items[0]).toEqual(item({ allergens: ['wheat', 'egg', 'soybean', 'pork'], pictograms: ['pork'] }));
    expect(r.menu.items[1]).toMatchObject({ ja: '日本酒', price: null, allergens: [], pictograms: ['alcohol'], category: -1 });
    expect(r.menu.items[2].price).toBe(0);
    expect(r.menu.items[2].allergens).toHaveLength(29);
    expect(r.menu.items[2].pictograms).toEqual(['pork', 'beef', 'alcohol', 'seafood-stock', 'raw', 'spicy', 'vegetarian', 'vegan']);
  });

  it('v1 で要素数が足りない品目は invalid', () => {
    expect(decodeMenu(wire([1, 'x', '', [['a', 'b', 'c', 100, 0]]]))).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeMenu(wire([1, 'x', '', 'items']))).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('v2 の往復', () => {
  it('エンコードは常に v2', () => {
    const json = LZString.decompressFromEncodedURIComponent(encodeMenu(menuOf()));
    expect(JSON.parse(json)[0]).toBe(2);
  });

  it('空メニュー（店名のみ、0 品）', () => {
    const m = menuOf({ shop: '居酒屋さくら', shopEn: 'Izakaya Sakura' });
    expect(roundTrip(m)).toEqual(m);
  });

  it('3 品・カテゴリ・通貨つきで全フィールドが一致', () => {
    const m = menuOf({
      shop: '食堂',
      shopEn: 'Shokudo',
      categories: [
        { ja: '料理', en: 'Food' },
        { ja: 'ドリンク', en: 'Drinks' },
      ],
      fx: { asOf: '2026-11-30', rates: [{ code: 'USD', yenPerUnit: 155 }, { code: 'KRW', yenPerUnit: 0.1083 }] },
      items: [
        item({ category: 0 }),
        item({ ja: '天ぷら', romaji: 'Tempura', en: 'Tempura', price: 1200, allergens: ['shrimp', 'wheat', 'egg'], pictograms: [], category: 0 }),
        item({ ja: '日本酒', romaji: 'Nihonshu', en: 'Sake', price: 700, allergens: [], pictograms: ['alcohol'], category: 1 }),
      ],
    });
    expect(roundTrip(m)).toEqual(m);
  });

  it('使っていないカテゴリは運ばず、添字を詰め直す', () => {
    const m = menuOf({
      categories: [{ ja: 'A', en: '' }, { ja: 'B', en: '' }, { ja: 'C', en: '' }],
      items: [item({ category: 2 }), item({ category: -1 })],
    });
    const r = roundTrip(m);
    expect(r.categories).toEqual([{ ja: 'C', en: '' }]);
    expect(r.items.map((i) => i.category)).toEqual([0, -1]);
  });

  it('分割情報の往復', () => {
    const r = decodeMenu(encodeMenu(menuOf({ items: [item()] }), { index: 2, count: 3 }));
    expect(r.ok && r.part).toEqual({ index: 2, count: 3 });
  });

  it('価格 null と 0', () => {
    const r = roundTrip(menuOf({ items: [item({ price: null }), item({ price: 0 })] }));
    expect(r.items[0].price).toBeNull();
    expect(r.items[1].price).toBe(0);
  });

  it('アレルゲン全 29 件（ビット 28 まで欠けない）とピクトグラム全件', () => {
    const r = roundTrip(menuOf({ items: [item({ allergens: [...ALLERGEN_IDS], pictograms: [...PICTOGRAM_IDS] })] }));
    expect(r.items[0].allergens).toEqual([...ALLERGEN_IDS]);
    expect(r.items[0].pictograms).toEqual([...PICTOGRAM_IDS]);
  });

  it('アレルゲンなし', () => {
    const m = menuOf({ items: [item({ allergens: [], pictograms: [] })] });
    expect(roundTrip(m)).toEqual(m);
  });

  it('絵文字・全角記号・# & = % を含む料理名', () => {
    const m = menuOf({ shop: '店#1&2=3%', shopEn: 'A&B', items: [item({ ja: '🍜特製＃ラーメン&=%', en: '100% #1 Ramen & Gyoza' })] });
    expect(roundTrip(m)).toEqual(m);
  });

  it('出力は URL フラグメントに安全な文字だけで構成される', () => {
    expect(encodeMenu(menuOf({ shop: '店', items: [item(), item({ ja: '🍣' })] }))).toMatch(/^[A-Za-z0-9+\-$]*$/);
  });
});

describe('v2 の不正値', () => {
  const v2 = (part: unknown, fx: unknown, cats: unknown, items: unknown) => wire([2, '店', 'Shop', part, fx, cats, items]);
  const row = (cat = -1) => ['a', '', '', 100, 1, 0, cat];

  it('カテゴリ添字が範囲外なら「カテゴリなし」', () => {
    const r = decodeMenu(v2(0, 0, [['料理', 'Food']], [row(0), row(5), row(-3)]));
    expect(r.ok && r.menu.items.map((i) => i.category)).toEqual([0, -1, -1]);
  });

  it.each([
    [[0, 2]],
    [[3, 2]],
    [[1, 7]],
    [[1, 1]],
    [[1.5, 2]],
    ['x'],
  ])('分割情報が不正 %j なら単独扱い', (part) => {
    const r = decodeMenu(v2(part, 0, [], [row()]));
    expect(r.ok).toBe(true);
    expect(r.ok && r.part).toBeNull();
  });

  it('通貨コードが許可リスト外・レートが 0 以下なら通貨なし', () => {
    for (const fx of [['2026-11-30', [['XXX', 150]]], ['2026-11-30', [['USD', 0]]], ['2026-11-30', [['USD', -5]]], ['bad', [['USD', 150]]], 'x']) {
      const r = decodeMenu(v2(0, fx, [], [row()]));
      expect(r.ok && r.menu.fx).toBeNull();
    }
  });

  it('品目の要素数が 7 未満・品目やカテゴリが配列でない → invalid', () => {
    expect(decodeMenu(v2(0, 0, [], [['a', '', '', 100, 0, 0]]))).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeMenu(v2(0, 0, [], 'x'))).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeMenu(v2(0, 0, 'x', []))).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('decodeMenu の異常系', () => {
  it('空文字 → empty', () => expect(decodeMenu('')).toEqual({ ok: false, reason: 'empty' }));
  it('解凍できない → corrupt', () => expect(decodeMenu('!!!')).toEqual({ ok: false, reason: 'corrupt' }));
  it('有効な圧縮だが JSON でない → corrupt', () => {
    expect(decodeMenu(LZString.compressToEncodedURIComponent('not json {'))).toEqual({ ok: false, reason: 'corrupt' });
    expect(decodeMenu(wire({ a: 1 }))).toEqual({ ok: false, reason: 'corrupt' });
  });
  it('未知のバージョン → version', () => {
    expect(decodeMenu(wire([3, 'x', '', 0, 0, [], []]))).toEqual({ ok: false, reason: 'version' });
  });

  it('未知ビットが立ったマスクは無視して復元できる', () => {
    const r = decodeMenu(wire([1, 'x', '', [['a', '', '', 100, 2 ** 40 + 1, 2 ** 20 + 4]]]));
    expect(r.ok && r.menu.items[0].allergens).toEqual(['shrimp']);
    expect(r.ok && r.menu.items[0].pictograms).toEqual(['alcohol']);
  });

  it('上限を超える品目は切り詰められる', () => {
    const items = Array.from({ length: 200 }, (_, i) => [`品${i}`, '', '', 100, 0, 0, -1]);
    const r = decodeMenu(wire([2, 'x', '', 0, 0, [], items]));
    expect(r.ok && r.menu.items.length).toBeLessThan(200);
  });

  it('どの入力でも例外を投げない（ランダム 200 件）', () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$!@#%&*()=';
    let seed = 42;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let n = 0; n < 200; n++) {
      const len = Math.floor(rand() * 120);
      let s = '';
      for (let i = 0; i < len; i++) s += chars[Math.floor(rand() * chars.length)];
      expect(() => decodeMenu(s)).not.toThrow();
    }
  });
});
