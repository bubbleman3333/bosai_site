import { describe, expect, it } from 'vitest';
import { buildIndex, normalize, search, terms } from '../src/lib/search.ts';

const ctx = { base: '/bosai_site/tools/', appsRoot: '/bosai_site/' };
const index = buildIndex(ctx);
const keys = (q: string, n = 12) => search(index, q, n).map((h) => h.key);
const hrefs = (q: string, n = 12) => search(index, q, n).map((h) => h.href);

describe('normalize', () => {
  it('全角英数・大文字・カタカナ・区切りをそろえる', () => {
    expect(normalize('ＱＲコード')).toBe('qrこーど');
    expect(normalize('Wi-Fi')).toBe('wifi');
    expect(normalize(' 税込・税抜 ')).toBe('税込税抜');
    expect(normalize('PDF')).toBe('pdf');
  });
  it('空白で語に分ける（全角空白も）', () => {
    expect(terms('画像　圧縮 jpg')).toEqual(['画像', '圧縮', 'jpg']);
    expect(terms('   ')).toEqual([]);
  });
});

describe('search', () => {
  it('空の入力は 0 件', () => {
    expect(search(index, '')).toEqual([]);
  });

  it('「pdf」で PDF を作れるツールと、近日公開の PDF ツールが出る', () => {
    const k = keys('pdf', 20);
    expect(k).toContain('freelance-docs');
    expect(k).toContain('tojiru');
    expect(k).toContain('freelance-docs/seikyusho/');
    expect(k).toContain('qrin/insatsu/');
  });

  it('「税込」で税込・税抜の計算ページへ直接飛べる', () => {
    const top3 = hrefs('税込', 3);
    expect(top3).toContain('/bosai_site/sanyo/zeikomi-zeinuki/');
    expect(top3).toContain('/bosai_site/sanyo/shohizei/');
  });

  it('「qr」「ＱＲ」で QR コードのツールが先頭', () => {
    expect(keys('qr')[0]).toBe('qrin');
    expect(keys('ＱＲ')[0]).toBe('qrin');
    expect(hrefs('qr')[0]).toBe('/bosai_site/qrin/');
  });

  it('複数の語は AND（「qr wifi」→ Wi-Fi の QR ページ）', () => {
    expect(keys('qr wifi')[0]).toBe('qrin/wifi/');
    expect(keys('画像 圧縮')[0]).toMatch(/^chijimi/);
  });

  it('カタカナ・ひらがなの違いを吸収する', () => {
    expect(keys('くりっぷぼーど')).toContain('hikidashi');
    expect(keys('ワリカン')).toContain('sanyo/warikan/');
  });

  it('言いかえ（キーワード）で探せる', () => {
    expect(keys('インスタ')).toContain('mojikazoe/instagram-moji-count/');
    expect(keys('iphone 写真')).toContain('chijimi/heic-jpg/');
    expect(keys('年齢')[0]).toBe('hizuke/nenrei/');
    expect(keys('ポモドーロ').slice(0, 3)).toEqual(expect.arrayContaining(['komado']));
    expect(keys('立て替え')[0]).toBe('tatekae');
    expect(keys('メルカリ')).toEqual(expect.arrayContaining(['chijimi/mercari/', 'tedori/mercari-tesuryo/', 'tedori-ext']));
  });

  it('デスクトップアプリはダウンロードの案内へ、カテゴリはカテゴリページへ', () => {
    expect(search(index, 'スクショ')[0].href).toBe('/bosai_site/tools/desktop/#shotdana');
    expect(search(index, 'デスクトップアプリ').some((h) => h.href === '/bosai_site/tools/desktop/')).toBe(true);
  });

  it('近日公開は soon の印がつく', () => {
    const ext = search(index, 'chrome 拡張').find((h) => h.key === 'tedori-ext')!;
    expect(ext.soon).toBe(true);
    expect(search(index, 'tedori').find((h) => h.key === 'tedori')!.soon).toBe(false);
    expect(search(index, 'tedori').find((h) => h.key === 'tedori')!.href).toBe('/bosai_site/tedori/');
    expect(search(index, 'tojiru')[0].soon).toBe(false);
  });

  it('「pdf 結合」で PDF 結合のページへ直接', () => {
    expect(hrefs('pdf 結合')[0]).toBe('/bosai_site/tojiru/ketsugou/');
  });

  it('見つからない語は 0 件', () => {
    expect(search(index, 'zzzzqqq')).toEqual([]);
  });

  it('件数の上限', () => {
    expect(search(index, 'の', 5).length).toBeLessThanOrEqual(5);
  });
});
