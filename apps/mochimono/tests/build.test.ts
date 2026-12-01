import { describe, expect, it } from 'vitest';
import { applies, buildItems, condText, createList, defaultCond, defaultDate, duplicateList, normalizeCond, progress, qtyLabel, qtyOf, rebuild, seasonOf } from '../src/core/build.ts';
import { tplById } from '../src/data/templates.ts';
import type { Cond, Template } from '../src/core/types.ts';

const ryokou = tplById('ryokou')!;
const bousai = tplById('bousai')!;
const c = (t: Template, x: Partial<Cond>) => normalizeCond(t, { season: 'spring', opts: [], ...x });
const qty = (t: Template, cond: Cond, id: string) => buildItems(t, cond).find((i) => i.id === id)?.qty;

describe('条件による数量', () => {
  it('2 泊なら下着は 3 枚、日帰りは 1 枚、10 泊でも洗濯前提で 7 枚まで', () => {
    expect(qty(ryokou, c(ryokou, { n: 2, adults: 1 }), 'under')).toBe(3);
    expect(qty(ryokou, c(ryokou, { n: 0, adults: 1 }), 'under')).toBe(1);
    expect(qty(ryokou, c(ryokou, { n: 10, adults: 1 }), 'under')).toBe(7);
  });
  it('人数ぶんに増える（大人 2・子ども 1 で 2 泊なら 9 枚）。子どもの予備は子どもの数ぶん', () => {
    const cond = c(ryokou, { n: 2, adults: 2, kids: 1 });
    expect(qty(ryokou, cond, 'under')).toBe(9);
    expect(qty(ryokou, cond, 'kspare')).toBe(2);
    expect(qty(ryokou, c(ryokou, { n: 2, adults: 2 }), 'kspare')).toBeUndefined();
  });
  it('日帰りでは泊まりの物（歯ブラシ・パジャマ・着替え）が入らない', () => {
    const ids = buildItems(ryokou, c(ryokou, { n: 0 })).map((i) => i.id);
    expect(ids).not.toContain('toothbrush');
    expect(ids).not.toContain('pajama');
    expect(ids).not.toContain('tops');
  });
  it('冬は防寒具とカイロ、夏は帽子と虫よけ', () => {
    const w = buildItems(ryokou, c(ryokou, { n: 1, season: 'winter' })).map((i) => i.id);
    expect(w).toEqual(expect.arrayContaining(['coat', 'muffler', 'kairo']));
    expect(w).not.toContain('bugs');
    const s = buildItems(ryokou, c(ryokou, { n: 1, season: 'summer' })).map((i) => i.id);
    expect(s).toEqual(expect.arrayContaining(['hat', 'bugs', 'sunscreen']));
    expect(s).not.toContain('coat');
    expect(qty(ryokou, c(ryokou, { n: 1, adults: 2, season: 'winter' }), 'kairo')).toBe(4);
  });
  it('オプション: 車なら免許証、赤ちゃん連れを選ぶと子どもが 1 人になりおむつが 1 日 8 枚', () => {
    expect(buildItems(ryokou, c(ryokou, { opts: ['car'] })).map((i) => i.id)).toContain('license');
    const b = c(ryokou, { n: 1, adults: 2, kids: 0, opts: ['baby'] });
    expect(b.kids).toBe(1);
    expect(qty(ryokou, b, 'diaper')).toBe(16);
  });
  it('防災: 水は 1 人 1 日 3 L、簡易トイレは 1 人 1 日 5 回分（4 人・7 日で 84 L・140 回分）', () => {
    const cond = c(bousai, { n: 7, adults: 2, kids: 2 });
    expect(qty(bousai, cond, 'water')).toBe(84);
    expect(qty(bousai, cond, 'toilet')).toBe(140);
    expect(qty(bousai, c(bousai, { n: 3, adults: 1 }), 'water')).toBe(9);
    // 懐中電灯は大人の数
    expect(qty(bousai, cond, 'flashlight')).toBe(2);
  });
  it('qtyOf: 下限・上限・グループ', () => {
    const t = { dur: { label: '', unit: '', kind: 'nights' as const, min: 0, max: 9 } };
    const cond = { n: 4, adults: 3, kids: 0, season: 'spring' as const, opts: [] };
    expect(qtyOf({ by: 'nights', n: 0.5, unit: '' }, t, cond)).toBe(2);
    expect(qtyOf({ by: 'days', min: 6, unit: '' }, t, cond)).toBe(6);
    expect(qtyOf({ by: 'days', who: 'adults', max: 2, unit: '' }, t, cond)).toBe(6);
    expect(qtyOf(undefined, t, cond)).toBe(1);
  });
  it('applies: 子どもの有無・オプションの否定・泊数', () => {
    const cond = { n: 1, adults: 1, kids: 0, season: 'winter' as const, opts: ['car'] };
    expect(applies({ kids: false }, cond)).toBe(true);
    expect(applies({ kids: true }, cond)).toBe(false);
    expect(applies({ notOpt: ['car'] }, cond)).toBe(false);
    expect(applies({ minN: 2 }, cond)).toBe(false);
    expect(applies({ season: ['winter'], opt: ['car', 'plane'] }, cond)).toBe(true);
  });
});

describe('条件の整え方・既定', () => {
  it('範囲外の値をそろえる', () => {
    const n = normalizeCond(ryokou, { n: 99, adults: -1, kids: 0, season: 'xx' as never, opts: ['car', 'nope', 'car'] });
    expect(n).toEqual({ n: 14, adults: 1, kids: 0, season: 'spring', opts: ['car'] });
  });
  it('季節は月から、やることの基準日はテンプレートごとの既定', () => {
    expect([1, 3, 6, 9, 12].map(seasonOf)).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter']);
    expect(defaultCond(ryokou, '2026-12-01').season).toBe('winter');
    expect(defaultCond(tplById('hikkoshi')!, '2026-12-01').date).toBe('2026-12-31');
    expect(defaultDate({ dateOffset: 'yearEnd' }, '2026-12-01')).toBe('2026-12-30');
    expect(defaultDate({ dateOffset: 'yearEnd' }, '2026-12-31')).toBe('2027-12-30');
    expect(defaultDate({ dateOffset: 'april' }, '2026-12-01')).toBe('2027-04-06');
    expect(defaultDate({ dateOffset: 'april' }, '2027-02-01')).toBe('2027-04-06');
  });
  it('condText', () => {
    expect(condText(ryokou, c(ryokou, { n: 2, adults: 2, kids: 1, season: 'winter', opts: ['car'] }))).toBe('2泊3日・大人2人・子ども1人・冬・車で行く');
    expect(condText(ryokou, c(ryokou, { n: 0 }))).toContain('日帰り');
    expect(condText(bousai, c(bousai, { n: 7 }))).toContain('7日分');
  });
});

describe('リストの作成・作り直し・複製', () => {
  it('毎回忘れる物は印がつき、テンプレートに無い物は足される', () => {
    const l = createList(ryokou, c(ryokou, { n: 1 }), 1, [
      { name: '財布（現金・カード）', tpl: 'ryokou', cat: 'kicho' },
      { name: '日傘', tpl: 'ryokou', cat: 'other' },
      { name: '関係ない', tpl: 'camp', cat: 'site' },
    ]);
    expect(l.items.find((i) => i.id === 'wallet')!.star).toBe(true);
    expect(l.items.find((i) => i.name === '日傘')).toMatchObject({ star: true, cat: 'other' });
    expect(l.items.some((i) => i.name === '関係ない')).toBe(false);
  });
  it('条件を変えると数量が変わり、チェック・名前・自分で足した項目は残る', () => {
    const l = createList(ryokou, c(ryokou, { n: 1 }), 1);
    l.items.find((i) => i.id === 'wallet')!.done = true;
    l.items.find((i) => i.id === 'under')!.name = '下着（速乾）';
    l.items.push({ id: 'cX', name: '日傘', cat: 'other', qty: 1, unit: '', done: true });
    const r = rebuild(l, ryokou, c(ryokou, { n: 3, season: 'winter' }), 2);
    expect(r.items.find((i) => i.id === 'wallet')!.done).toBe(true);
    expect(r.items.find((i) => i.id === 'under')).toMatchObject({ name: '下着（速乾）', qty: 4 });
    expect(r.items.find((i) => i.id === 'cX')!.done).toBe(true);
    expect(r.items.some((i) => i.id === 'coat')).toBe(true);
    expect(r.updated).toBe(2);
  });
  it('複製するとチェックが外れ、印は残る。進み具合と数量の表示', () => {
    const l = createList(ryokou, c(ryokou, { n: 1 }), 1);
    l.items.forEach((i, n) => (i.done = n % 2 === 0));
    l.items[0].star = true;
    const p = progress(l.items);
    expect(p.done).toBe(Math.ceil(l.items.length / 2));
    const d = duplicateList(l, 5);
    expect(d.id).not.toBe(l.id);
    expect(progress(d.items).done).toBe(0);
    expect(d.items[0].star).toBe(true);
    expect(qtyLabel({ qty: 3, unit: '枚' })).toBe('3枚');
    expect(qtyLabel({ qty: 1, unit: '' })).toBe('');
    expect(qtyLabel({ qty: 2, unit: '' })).toBe('2こ');
  });
});
