import { describe, expect, it } from 'vitest';
import { decodeBukken, encodeBukken, shareUrl } from '../src/core/share.ts';
import { defaultData, emptyBukken, fixBukken, fixData, MAX_BUKKEN } from '../src/core/store.ts';

describe('保存データの修復', () => {
  it('壊れた値でも既定の形になる', () => {
    expect(fixData(null)).toMatchObject({ version: 1, list: [], years: 4, theme: 'auto' });
    expect(fixData('x').list).toEqual([]);
    const d = fixData({ list: [{ id: 'a', rent: '90000', chukai: 'bad', moveIn: 'x', mae: 'y', cycleY: 0 }, { id: 'a' }, 3], years: 99, theme: 'dark' });
    expect(d.list).toHaveLength(3);
    expect(d.list[0]).toMatchObject({ id: 'a', rent: 90000, chukai: 'max', moveIn: '', mae: true, cycleY: 2 });
    expect(d.list[1].id).not.toBe('a');
    expect(d.years).toBe(30);
    expect(d.theme).toBe('dark');
  });
  it('件数の上限', () => {
    expect(fixData({ list: Array.from({ length: 50 }, () => ({})) }).list).toHaveLength(MAX_BUKKEN);
  });
  it('既定値', () => {
    expect(defaultData().draft.shikiM10).toBe(10);
    expect(fixBukken({ name: 'x'.repeat(100) }).name).toHaveLength(60);
  });
});

describe('共有 URL', () => {
  it('条件を往復できる（メモは含めない・id は新しく）', () => {
    const b = emptyBukken({ id: 'keep', name: '駅前ハイツ 201', rent: 78000, kanri: 4000, shikiM10: 15, chukai: 'half', mae: false, moveIn: '2027-03-20', hiwari: 'd30', free: 1, memo: '内緒のメモ' });
    const s = encodeBukken(b);
    expect(s).toMatch(/^[\w-]+$/);
    const r = decodeBukken(s)!;
    expect(r).toMatchObject({ name: '駅前ハイツ 201', rent: 78000, kanri: 4000, shikiM10: 15, chukai: 'half', mae: false, moveIn: '2027-03-20', hiwari: 'd30', free: 1, memo: '' });
    expect(r.id).not.toBe('keep');
    expect(shareUrl('https://e.x/sumai/', b)).toBe(`https://e.x/sumai/?b=${s}`);
  });
  it('壊れた文字列は null', () => {
    expect(decodeBukken('')).toBeNull();
    expect(decodeBukken('!!!')).toBeNull();
    expect(decodeBukken(btoa('[2,1]'))).toBeNull();
    expect(decodeBukken('a'.repeat(3000))).toBeNull();
  });
});
