import { describe, expect, it } from 'vitest';
import { defaultHousehold, emptyCard, makeBackup, parseBackup } from '../src/lib/backup';
import type { Item } from '../src/lib/types';

const items: Item[] = [
  { id: 'a', name: '保存水', category: 'water', count: 6, perUnit: 2, expiry: '2030-01-01', note: '', updatedAt: 't' },
];

describe('backup', () => {
  it('書き出したものをそのまま読み戻せる', () => {
    const b = makeBackup(defaultHousehold(), items, emptyCard(), new Date(0));
    expect(parseBackup(JSON.stringify(b))).toEqual(b);
  });

  it('別アプリ・壊れた JSON・不正な日付を拒否する', () => {
    expect(() => parseBackup('{')).toThrow('JSON');
    expect(() => parseBackup('{"app":"x","version":1,"items":[]}')).toThrow('バックアップファイルではありません');
    const bad = makeBackup(defaultHousehold(), [{ ...items[0], expiry: '2026-02-30' }], emptyCard());
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('期限');
  });

  it('未知のカテゴリは other に、重複 ID は付け替える', () => {
    const b = makeBackup(defaultHousehold(), [items[0], { ...items[0], category: 'zzz' as never }], emptyCard());
    const parsed = parseBackup(JSON.stringify(b));
    expect(parsed.items[1].category).toBe('other');
    expect(new Set(parsed.items.map((i) => i.id)).size).toBe(2);
  });
});
