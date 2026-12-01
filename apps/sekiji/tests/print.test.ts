import { describe, expect, it } from 'vitest';
import { emWidth, fitText, splitTwo } from '../src/lib/fit.ts';
import { CARD_SPECS, FORMATS, fitsA4, impose, paginate, perSheet } from '../src/lib/paper.ts';
import { gyouOf, sortByKana, toHiragana } from '../src/lib/kana.ts';
import { suggestRank } from '../src/lib/rank.ts';

describe('肩書きの縮小', () => {
  it('短い肩書きはそのまま、長い肩書きは小さく、さらに長いと 2 行', () => {
    expect(emWidth('新郎友人')).toBe(4);
    expect(emWidth('ABC abc')).toBeCloseTo(0.65 * 3 + 0.3 + 0.55 * 3);
    expect(fitText('新郎友人', 40, 3, 2)).toEqual({ size: 3, lines: ['新郎友人'], shrunk: false });
    const long = fitText('株式会社さくら商事営業部部長', 30, 3, 2); // 14 字 × 3mm = 42mm > 30mm
    expect(long.shrunk).toBe(true);
    expect(long.lines).toHaveLength(1);
    expect(long.size).toBeCloseTo(30 / 14, 1);
    expect(long.size * emWidth(long.lines[0])).toBeLessThanOrEqual(30.01);
    const veryLong = fitText('株式会社さくら商事 東日本営業本部 第二営業部 部長', 30, 3, 2);
    expect(veryLong.lines).toHaveLength(2);
    expect(veryLong.size).toBeGreaterThanOrEqual(2);
    for (const l of veryLong.lines) expect(veryLong.size * emWidth(l)).toBeLessThanOrEqual(30.01 + 2 * 5);
    expect(fitText('', 30, 3, 2).lines).toEqual([]);
  });

  it('2 行に分ける位置は空白（無ければ半分）', () => {
    expect(splitTwo('株式会社さくら商事 営業部長')).toEqual(['株式会社さくら商事', '営業部長']);
    expect(splitTwo('あいうえおかきくけこ')).toEqual(['あいうえお', 'かきくけこ']);
  });
});

describe('紙と面付け', () => {
  it('席次表の紙: A3 二つ折りは 420×297mm、A4 二つ折りは 297×210mm', () => {
    expect(FORMATS.A3fold.paper).toEqual({ w: 420, h: 297 });
    expect(FORMATS.A4fold.paper).toEqual({ w: 297, h: 210 });
    expect(FORMATS.A3fold.folded).toBe(true);
    expect(FORMATS.A4.folded).toBe(false);
  });

  it('名刺サイズ 10 面: 91×55mm を左 14・上 11mm から 2 列 × 5 段', () => {
    const c = impose(CARD_SPECS.flat10);
    expect(c).toHaveLength(10);
    expect(c[0]).toEqual({ x: 14, y: 11, w: 91, h: 55, fold: null });
    expect(c[1]).toEqual({ x: 105, y: 11, w: 91, h: 55, fold: null });
    expect(c[9]).toEqual({ x: 105, y: 231, w: 91, h: 55, fold: null });
    // 右端 196mm・下端 286mm（A4 の 210×297 に収まり、左右・上下の余白が同じ）
    expect(c[9].x + c[9].w).toBe(196);
    expect(c[9].y + c[9].h).toBe(286);
  });

  it('二つ折り 4 面: 開いて 91×110mm、折り目は各面の真ん中', () => {
    const c = impose(CARD_SPECS.tent4);
    expect(c).toHaveLength(4);
    expect(c[0]).toEqual({ x: 14, y: 38.5, w: 91, h: 110, fold: 93.5 });
    expect(c[3]).toEqual({ x: 105, y: 148.5, w: 91, h: 110, fold: 203.5 });
    for (const x of c) expect(x.fold! - x.y).toBe(55);
  });

  it('二つ折り 6 面・補正つき', () => {
    const c = impose(CARD_SPECS.tent6, 1.5, -2);
    expect(c).toHaveLength(6);
    expect(c[0]).toEqual({ x: 16.5, y: 11.5, w: 90, h: 90, fold: 56.5 });
    expect(c[5].y + c[5].h).toBe(281.5);
  });

  it('どの面付けも A4 に収まる・ページ分け', () => {
    for (const s of Object.values(CARD_SPECS)) expect(fitsA4(s)).toBe(true);
    expect(perSheet(CARD_SPECS.flat10)).toBe(10);
    expect(paginate([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(paginate([], 4)).toEqual([[]]);
  });
});

describe('受付名簿（五十音）', () => {
  it('よみのひらがな化と行', () => {
    expect(toHiragana('アオバ イチロウ')).toBe('あおばいちろう');
    expect(toHiragana('ｼﾗｲｼ')).toBe('しらいし');
    expect(gyouOf('がっこう')).toBe('か行');
    expect(gyouOf('ぱんだ')).toBe('は行');
    expect(gyouOf('わたなべ')).toBe('わ行');
    expect(gyouOf('ゆうき')).toBe('や行');
    expect(gyouOf('Smith')).toBe('その他');
  });

  it('五十音順（濁音は清音と同じ行・よみの無い人は最後）', () => {
    const list = [
      { name: '渡辺', yomi: 'わたなべ' },
      { name: '後藤', yomi: 'ごとう' },
      { name: '小池', yomi: 'こいけ' },
      { name: '阿部', yomi: 'あべ' },
      { name: 'よみ無し', yomi: '' },
      { name: '佐藤', yomi: 'サトウ' },
      { name: '伊藤', yomi: 'いとう' },
    ];
    expect(sortByKana(list).map((x) => x.name)).toEqual(['阿部', '伊藤', '小池', '後藤', '佐藤', '渡辺', 'よみ無し']);
  });
});

describe('格の推定', () => {
  it('肩書きから', () => {
    expect(suggestRank('主賓')).toBe(1);
    expect(suggestRank('株式会社さくら商事 代表取締役')).toBe(2);
    expect(suggestRank('新郎恩師')).toBe(3);
    expect(suggestRank('新郎勤務先上司')).toBe(4);
    expect(suggestRank('新婦会社同僚')).toBe(6);
    expect(suggestRank('新郎大学友人')).toBe(7);
    expect(suggestRank('新郎伯父')).toBe(8);
    expect(suggestRank('新婦祖父')).toBe(8);
    expect(suggestRank('新婦父')).toBe(9);
    expect(suggestRank('', '友人')).toBe(7);
  });
});
