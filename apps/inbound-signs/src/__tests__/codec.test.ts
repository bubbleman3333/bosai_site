import { describe, expect, it } from 'vitest';
import LZString from 'lz-string';
import { decodeMenu, encodeMenu } from '../lib/codec';
import type { Menu, MenuItem } from '../lib/menu';
import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';

const item = (over: Partial<MenuItem> = {}): MenuItem => ({
  ja: '醤油ラーメン',
  romaji: 'Shoyu Ramen',
  en: 'Soy Sauce Ramen',
  price: 900,
  allergens: ['wheat', 'egg', 'soybean'],
  pictograms: ['pork'],
  ...over,
});

function roundTrip(menu: Menu): Menu {
  const r = decodeMenu(encodeMenu(menu));
  if (!r.ok) throw new Error(`decode failed: ${r.reason}`);
  return r.menu;
}

const wire = (data: unknown) => LZString.compressToEncodedURIComponent(JSON.stringify(data));

describe('encodeMenu / decodeMenu の往復', () => {
  it('空メニュー（店名のみ、0 品）', () => {
    const m: Menu = { shop: '居酒屋さくら', shopEn: 'Izakaya Sakura', items: [] };
    expect(roundTrip(m)).toEqual(m);
  });

  it('3 品で全フィールドが一致', () => {
    const m: Menu = {
      shop: '食堂',
      shopEn: 'Shokudo',
      items: [
        item(),
        item({ ja: '天ぷら', romaji: 'Tempura', en: 'Tempura', price: 1200, allergens: ['shrimp', 'wheat', 'egg'], pictograms: [] }),
        item({ ja: '日本酒', romaji: 'Nihonshu', en: 'Sake', price: 700, allergens: [], pictograms: ['alcohol'] }),
      ],
    };
    expect(roundTrip(m)).toEqual(m);
  });

  it('価格 null と 0', () => {
    const m: Menu = { shop: 'x', shopEn: '', items: [item({ price: null }), item({ price: 0 })] };
    const r = roundTrip(m);
    expect(r.items[0].price).toBeNull();
    expect(r.items[1].price).toBe(0);
  });

  it('アレルゲン全 29 件（ビット 28 まで欠けない）とピクトグラム全 8 件', () => {
    const m: Menu = { shop: 'x', shopEn: '', items: [item({ allergens: [...ALLERGEN_IDS], pictograms: [...PICTOGRAM_IDS] })] };
    const r = roundTrip(m);
    expect(r.items[0].allergens).toEqual([...ALLERGEN_IDS]);
    expect(r.items[0].pictograms).toEqual([...PICTOGRAM_IDS]);
  });

  it('アレルゲンなし', () => {
    const m: Menu = { shop: 'x', shopEn: '', items: [item({ allergens: [], pictograms: [] })] };
    expect(roundTrip(m)).toEqual(m);
  });

  it('絵文字・全角記号・# & = % を含む料理名', () => {
    const m: Menu = { shop: '店#1&2=3%', shopEn: 'A&B', items: [item({ ja: '🍜特製＃ラーメン&=%', en: '100% #1 Ramen & Gyoza' })] };
    expect(roundTrip(m)).toEqual(m);
  });

  it('出力は URL フラグメントに安全な文字だけで構成される', () => {
    const m: Menu = { shop: '店', shopEn: '', items: [item(), item({ ja: '🍣' })] };
    expect(encodeMenu(m)).toMatch(/^[A-Za-z0-9+\-$]*$/);
  });
});

describe('decodeMenu の異常系', () => {
  it('空文字 → empty', () => {
    expect(decodeMenu('')).toEqual({ ok: false, reason: 'empty' });
  });

  it('解凍できない → corrupt', () => {
    expect(decodeMenu('!!!')).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('有効な圧縮だが JSON でない → corrupt', () => {
    expect(decodeMenu(LZString.compressToEncodedURIComponent('not json {'))).toEqual({ ok: false, reason: 'corrupt' });
  });

  it('バージョン 2 → version', () => {
    expect(decodeMenu(wire([2, 'x', '', []]))).toEqual({ ok: false, reason: 'version' });
  });

  it('品目が配列でない、要素数が足りない → invalid', () => {
    expect(decodeMenu(wire([1, 'x', '', 'items']))).toEqual({ ok: false, reason: 'invalid' });
    expect(decodeMenu(wire([1, 'x', '', [['a', 'b', 'c', 100, 0]]]))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('未知ビットが立ったマスクは無視して復元できる', () => {
    const r = decodeMenu(wire([1, 'x', '', [['a', '', '', 100, 2 ** 40 + 1, 2 ** 20 + 4]]]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.menu.items[0].allergens).toEqual(['shrimp']);
      expect(r.menu.items[0].pictograms).toEqual(['alcohol']);
    }
  });

  it('41 品以上は 40 品に切り詰められる', () => {
    const items = Array.from({ length: 45 }, (_, i) => [`品${i}`, '', '', 100, 0, 0]);
    const r = decodeMenu(wire([1, 'x', '', items]));
    expect(r.ok && r.menu.items.length).toBe(40);
  });

  it('どの入力でも例外を投げない（ランダム 200 件）', () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$!@#%&*()=';
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let n = 0; n < 200; n++) {
      const len = Math.floor(rand() * 120);
      let s = '';
      for (let i = 0; i < len; i++) s += chars[Math.floor(rand() * chars.length)];
      expect(() => decodeMenu(s)).not.toThrow();
    }
  });
});
