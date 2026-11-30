import { describe, expect, it } from 'vitest';
import { buildShareUrl, classifyUrlLength } from '../lib/shareUrl';
import { decodeMenu } from '../lib/codec';
import { parseHash } from '../router';
import type { Menu } from '../lib/menu';

describe('classifyUrlLength', () => {
  it('閾値の境界', () => {
    expect(classifyUrlLength(1200)).toBe('ok');
    expect(classifyUrlLength(1201)).toBe('warn');
    expect(classifyUrlLength(2000)).toBe('warn');
    expect(classifyUrlLength(2001)).toBe('too-long');
  });
});

const BASE = 'https://example.com/inbound-signs/index.html';

describe('buildShareUrl', () => {
  it('base + #m= で始まり、parseHash → decodeMenu で元に戻る', () => {
    const menu: Menu = {
      shop: 'そば処',
      shopEn: 'Sobadokoro',
      categories: [],
      fx: null,
      items: [{ ja: 'ざるそば', romaji: 'Zaru Soba', en: 'Cold Soba', price: 800, allergens: ['wheat', 'buckwheat'], pictograms: ['seafood-stock'], category: -1 }],
    };
    const url = buildShareUrl(menu, BASE);
    expect(url.startsWith(`${BASE}#m=`)).toBe(true);
    const route = parseHash(new URL(url).hash);
    expect(route.type).toBe('viewer');
    if (route.type === 'viewer') {
      const r = decodeMenu(route.payload);
      expect(r.ok && r.menu).toEqual(menu);
    }
  });

  it('実測: 品数ごとの URL 長（20 品が too-long にならない）', () => {
    const names = ['醤油ラーメン餃子', '味噌ラーメン大盛', '塩ラーメン特製版', '鶏の唐揚げ定食', '豚の生姜焼き膳', '海老天ぷら盛合', '鮭の塩焼き定食', '牛すき焼き御膳'];
    const make = (n: number): Menu => ({
      shop: '居酒屋さくら',
      shopEn: 'Izakaya Sakura',
      categories: [],
      fx: null,
      items: Array.from({ length: n }, (_, i) => ({
        ja: names[i % names.length],
        romaji: `Shoyu Ramen ${String(i).padStart(3, '0')}`.slice(0, 15),
        en: `Soy Sauce Ramen No.${i}`.slice(0, 20),
        price: 800 + i * 10,
        allergens: ['wheat', 'egg', 'soybean'],
        pictograms: [],
        category: -1,
      })),
    });
    const lens: Record<number, number> = {};
    for (const n of [10, 20, 30, 40]) lens[n] = buildShareUrl(make(n), BASE).length;
    console.info('URL 長の実測（base 込み）', lens);
    expect(classifyUrlLength(lens[20])).not.toBe('too-long');
  });
});
