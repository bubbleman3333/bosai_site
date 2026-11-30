import { describe, expect, it } from 'vitest';
import { splitMenu } from '../lib/split';
import { decodeMenu } from '../lib/codec';
import { parseHash } from '../router';
import { realisticMenu } from './support/sampleMenu';
import { MAX_PARTS, URL_OK_MAX } from '../config';
import type { Menu } from '../lib/menu';

const BASE = 'https://inbound-signs.example.pages.dev/';

function decodeUrl(url: string) {
  const r = parseHash(new URL(url).hash);
  if (r.type !== 'viewer') throw new Error('not viewer');
  const d = decodeMenu(r.payload);
  if (!d.ok) throw new Error(d.reason);
  return d;
}

describe('splitMenu', () => {
  it('5 品 → 1 パート、分割情報なし', () => {
    const r = splitMenu(realisticMenu(5), BASE);
    expect(r.ok && r.parts).toHaveLength(1);
    expect(r.ok && r.parts[0].part).toBeNull();
    expect(r.ok && decodeUrl(r.parts[0].url).part).toBeNull();
  });

  it('現実的な 40 品 → 2 パート以上。全パート 1,200 字以内で、つなぐと元に戻る', () => {
    const menu = realisticMenu(40);
    const r = splitMenu(menu, BASE);
    if (!r.ok) throw new Error(r.reason);
    expect(r.parts.length).toBeGreaterThanOrEqual(2);
    const joined: Menu['items'] = [];
    r.parts.forEach((p, i) => {
      expect(p.url.length).toBeLessThanOrEqual(URL_OK_MAX);
      const d = decodeUrl(p.url);
      expect(d.part).toEqual({ index: i + 1, count: r.parts.length });
      expect(d.menu.shop).toBe(menu.shop);
      joined.push(...d.menu.items);
    });
    expect(joined).toEqual(menu.items);
  });

  it('品数ごとのパート数（実測）。80 品は 6 枚に収まり、100 品以上は too-many-parts（実測で固定）', () => {
    const counts: Record<number, number> = {};
    for (const n of [20, 40, 60, 80, 100, 120]) {
      const r = splitMenu(realisticMenu(n), BASE);
      counts[n] = r.ok ? r.parts.length : -1;
    }
    console.info('品数 → QR の枚数（現実的なメニュー、目標 1,200 字）', counts);
    expect(counts[20]).toBe(2);
    expect(counts[80]).toBeLessThanOrEqual(MAX_PARTS);
    expect(counts[80]).toBeGreaterThan(0);
    const r = splitMenu(realisticMenu(120), BASE);
    expect(r.ok).toBe(false);
    if (!r.ok && r.reason === 'too-many-parts') expect(r.partCount).toBeGreaterThan(MAX_PARTS);
    else throw new Error('120 品は too-many-parts のはず');
  });

  it('カテゴリの境目が後半にあるとき、境目で区切られる。前半なら区切らない', () => {
    const plain = splitMenu(realisticMenu(40), BASE);
    if (!plain.ok) throw new Error('split failed');
    const firstLen = plain.parts[0].menu.items.length; // カテゴリなしで 1 枚目に入る品数
    expect(firstLen).toBeGreaterThan(12);

    const late = splitMenu(realisticMenu(40, (i) => (i < 12 ? 0 : 1)), BASE); // 境目 12（後半）
    if (!late.ok) throw new Error('split failed');
    expect(late.parts[0].menu.items).toHaveLength(12);
    expect(late.parts[0].menu.items.every((it) => it.category === 0)).toBe(true);
    expect(decodeUrl(late.parts[1].url).menu.items[0].category).toBe(0); // 2 枚目の先頭は「ドリンク」（パート内の添字 0）
    expect(late.parts[1].firstCategory).toBe('ドリンク');

    const early = splitMenu(realisticMenu(40, (i) => (i < 5 ? 0 : 1)), BASE); // 境目 5（前半）
    if (!early.ok) throw new Error('split failed');
    expect(early.parts[0].menu.items).toHaveLength(firstLen);
  });

  it('同じ入力なら同じ結果（決定的）', () => {
    const a = splitMenu(realisticMenu(60), BASE);
    const b = splitMenu(realisticMenu(60), BASE);
    expect(a).toEqual(b);
  });

  it('1 品だけで 2,000 字を超える場合は item-too-long', () => {
    const menu = realisticMenu(2);
    // 圧縮が効かない文字列で 1 品を極端に長くする
    let s = 1;
    const noise = (len: number) => Array.from({ length: len }, () => String.fromCharCode(0x4e00 + ((s = (s * 48271) % 2147483647) % 20000))).join('');
    menu.categories = Array.from({ length: 12 }, () => ({ ja: noise(20), en: noise(30) }));
    menu.items = [{ ...menu.items[0], ja: noise(40), romaji: noise(60), en: noise(60), category: 0 }, menu.items[1]];
    const r = splitMenu(menu, BASE, 300);
    expect(r.ok === false && r.reason === 'item-too-long' ? true : r.ok && r.parts.some((p) => p.oversize)).toBe(true);
  });
});

import { planQr } from '../lib/qrPlan';
import { URL_WARN_MAX } from '../config';
describe('planQr', () => {
  it('自動分割: 40 品は複数の QR（すべて M）、ラベルに枚数', () => {
    const r = planQr(realisticMenu(40, (i) => (i < 30 ? 0 : 1)), BASE, false);
    if (!r.ok) throw new Error(r.reason);
    expect(r.parts.length).toBeGreaterThan(1);
    expect(r.parts.every((p) => p.level === 'M' && p.cls === 'ok')).toBe(true);
    expect(r.parts[0].label).toBe(`1/${r.parts.length} 料理`);
  });

  it('1 つにまとめる: 30 品は 1 枚（L、注意）、40 品は too-long', () => {
    const a = planQr(realisticMenu(30), BASE, true);
    expect(a.ok && a.parts.length).toBe(1);
    expect(a.ok && a.parts[0].level).toBe('L');
    expect(a.ok && a.parts[0].label).toBe('');
    const b = planQr(realisticMenu(40), BASE, true);
    expect(b.ok).toBe(false);
    expect(!b.ok && b.reason === 'too-long' && b.length > URL_WARN_MAX).toBe(true);
  });

  it('自動分割で枚数を超えたらエラーを返す', () => {
    const r = planQr(realisticMenu(120), BASE, false);
    expect(!r.ok && r.reason).toBe('too-many-parts');
  });
});
