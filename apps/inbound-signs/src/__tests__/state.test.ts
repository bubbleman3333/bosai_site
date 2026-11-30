import { describe, expect, it } from 'vitest';
import { emptyState, loadState, migrateV1, normalizeState, shareMenu, STATE_KEY, V1_MENU_KEY, V1_SIGN_KEY } from '../lib/state';
import { MAX_SIGN_DOCS } from '../lib/signDoc';

const v1Menu = {
  shop: '居酒屋さくら',
  shopEn: 'Izakaya Sakura',
  items: [{ ja: '枝豆', romaji: 'Edamame', en: 'Green Soybeans', price: 400, allergens: ['soybean'], pictograms: [] }],
};
const v1Sign = { signId: 'last-order', vars: { 'last-order': { time: '21:30' } }, langs: ['en', 'ko'], paper: 'A5', orient: 'landscape' };

describe('migrateV1', () => {
  it('v1 のメニュー（店名・品目）が profile.name と menu.items に移る', () => {
    const s = migrateV1(v1Menu, undefined);
    expect(s.profile.name).toBe('居酒屋さくら');
    expect(s.profile.nameEn).toBe('Izakaya Sakura');
    expect(s.menu.items).toEqual([{ ...v1Menu.items[0], category: -1 }]);
    expect(s.menu.categories).toEqual([]);
  });

  it('v1 の掲示物設定が draft に移る', () => {
    const s = migrateV1(undefined, v1Sign);
    expect(s.draft.blocks).toEqual([{ type: 'template', templateId: 'last-order', vars: { time: '21:30' } }]);
    expect(s.draft.langs).toEqual(['en', 'ko']);
    expect(s.draft.paper).toBe('A5');
    expect(s.draft.orientation).toBe('landscape');
  });

  it('v1 が壊れていても空状態で起動する', () => {
    const s = migrateV1('garbage', { signId: 'unknown', vars: 1 });
    expect(s.menu.items).toEqual([]);
    expect(s.draft.blocks[0]).toMatchObject({ type: 'template', templateId: 'no-shoes' });
  });
});

describe('loadState', () => {
  const store = (o: Record<string, unknown>) => (k: string) => (k in o ? (typeof o[k] === 'string' ? (o[k] as string) : JSON.stringify(o[k])) : null);

  it('v2 があればそれを読む（v1 は見ない）', () => {
    const v2 = { ...emptyState(), profile: { ...emptyState().profile, name: 'v2の店' } };
    expect(loadState(store({ [STATE_KEY]: v2, [V1_MENU_KEY]: v1Menu })).profile.name).toBe('v2の店');
  });

  it('v2 がなければ v1 を移行する', () => {
    const s = loadState(store({ [V1_MENU_KEY]: v1Menu, [V1_SIGN_KEY]: v1Sign }));
    expect(s.profile.name).toBe('居酒屋さくら');
    expect(s.draft.blocks[0]).toMatchObject({ templateId: 'last-order' });
  });

  it('何もなければ空、壊れた JSON でも空', () => {
    expect(loadState(store({})).menu.items).toEqual([]);
    expect(loadState(store({ [STATE_KEY]: '{oops' })).menu.items).toEqual([]);
    expect(loadState(() => {
      throw new Error('denied');
    }).schema).toBe(2);
  });
});

describe('normalizeState', () => {
  it('どんな入力でも例外を投げず、schema 2 を返す', () => {
    for (const v of [null, undefined, 1, 'x', [], { schema: 1 }, { schema: 2, menu: 'x', signDocs: 'x', draft: null, profile: 5 }]) {
      const s = normalizeState(v);
      expect(s.schema).toBe(2);
      expect(Array.isArray(s.signDocs)).toBe(true);
    }
  });

  it('未知のフィールドは捨てる', () => {
    const s = normalizeState({ ...emptyState(), evil: 1, profile: { ...emptyState().profile, extra: 'x' } }) as unknown as Record<string, unknown>;
    expect('evil' in s).toBe(false);
    expect('extra' in (s.profile as object)).toBe(false);
  });

  it(`signDocs が ${MAX_SIGN_DOCS + 1} 件以上なら ${MAX_SIGN_DOCS} 件に切る。ID の重複は 1 つに`, () => {
    const doc = (i: number) => ({ id: `d${i}`, blocks: [{ type: 'template', templateId: 'toilet', vars: {} }] });
    const s = normalizeState({ ...emptyState(), signDocs: [doc(0), doc(0), ...Array.from({ length: 40 }, (_, i) => doc(i + 1))] });
    expect(s.signDocs).toHaveLength(MAX_SIGN_DOCS);
    expect(new Set(s.signDocs.map((d) => d.id)).size).toBe(MAX_SIGN_DOCS);
  });

  it('shareMenu は店名を profile から付ける', () => {
    const s = migrateV1(v1Menu, undefined);
    expect(shareMenu(s)).toMatchObject({ shop: '居酒屋さくら', shopEn: 'Izakaya Sakura', items: s.menu.items });
  });
});
