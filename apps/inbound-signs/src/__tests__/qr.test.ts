import { describe, expect, it } from 'vitest';
import { encodeDecode, qrVersion } from './support/qrDecode';
import { buildShareUrl } from '../lib/shareUrl';
import { decodeMenu } from '../lib/codec';
import { parseHash } from '../router';
import type { Menu } from '../lib/menu';
import { URL_OK_MAX, URL_WARN_MAX } from '../config';

const BASE = 'https://inbound-signs.example.com/';
const URL_SAFE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$';

/** 指定の長さちょうどの、閲覧ページ風の URL（中身は疑似乱数の payload） */
function urlOfLength(len: number, seed = 7): string {
  const head = `${BASE}#m=`;
  let s = seed;
  let body = '';
  while (head.length + body.length < len) {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    body += URL_SAFE[s % URL_SAFE.length];
  }
  return head + body;
}

describe('QR を実際にデコードする', () => {
  it('3 品のメニューの URL が完全一致で読め、元のメニューに戻る', () => {
    const menu: Menu = {
      shop: '居酒屋さくら',
      shopEn: 'Izakaya Sakura',
      categories: [],
      fx: null,
      items: [
        { ja: '醤油ラーメン', romaji: 'Shoyu Ramen', en: 'Soy Sauce Ramen', price: 900, allergens: ['wheat', 'egg', 'soybean', 'pork'], pictograms: ['pork'], category: -1 },
        { ja: '海老天ぷら', romaji: 'Ebi Tempura', en: 'Shrimp Tempura', price: 1200, allergens: ['shrimp', 'wheat', 'egg'], pictograms: [], category: -1 },
        { ja: '日本酒', romaji: 'Nihonshu', en: 'Sake', price: 700, allergens: [], pictograms: ['alcohol'], category: -1 },
      ],
    };
    const url = buildShareUrl(menu, BASE);
    const read = encodeDecode(url, 'M');
    expect(read).toBe(url);
    const route = parseHash(new URL(read!).hash);
    expect(route.type === 'viewer' && decodeMenu(route.payload)).toEqual({ ok: true, menu, part: null });
  });

  it(`${URL_OK_MAX} 字ちょうど（レベル M）で読める`, () => {
    const url = urlOfLength(URL_OK_MAX);
    expect(url).toHaveLength(URL_OK_MAX);
    expect(encodeDecode(url, 'M')).toBe(url);
    console.info(`${URL_OK_MAX} 字・M のバージョン`, qrVersion(url, 'M'));
  });

  it(`${URL_WARN_MAX} 字ちょうど（レベル L）で読める`, () => {
    const url = urlOfLength(URL_WARN_MAX, 11);
    expect(url).toHaveLength(URL_WARN_MAX);
    expect(encodeDecode(url, 'L')).toBe(url);
    console.info(`${URL_WARN_MAX} 字・L のバージョン`, qrVersion(url, 'L'));
  });
});

import { splitMenu } from '../lib/split';
import { realisticMenu } from './support/sampleMenu';
describe('分割した QR', () => {
  it('各パートがそれぞれ読め、全パートをつなぐと元の品目列に戻る', () => {
    const menu = realisticMenu(45, (i) => (i < 30 ? 0 : 1));
    const r = splitMenu(menu, BASE);
    if (!r.ok) throw new Error(r.reason);
    expect(r.parts.length).toBeGreaterThan(1);
    const joined = r.parts.flatMap((p) => {
      const read = encodeDecode(p.url, 'M');
      expect(read).toBe(p.url);
      const route = parseHash(new URL(read!).hash);
      const d = route.type === 'viewer' ? decodeMenu(route.payload) : null;
      if (!d || !d.ok) throw new Error('decode failed');
      return d.menu.items.map((it) => [it.ja, it.en, it.price]);
    });
    expect(joined).toEqual(menu.items.map((it) => [it.ja, it.en, it.price]));
  });
});
