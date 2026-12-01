import { describe, expect, it } from 'vitest';
import { centeredCorner, formatPageNumber, numberAnchor, planNumbers, textAngle, visualSize, visualToUser } from '../src/lib/place.ts';

const box = { x: 0, y: 0, w: 600, h: 800 };

describe('回転したページの座標', () => {
  it('見た目の大きさ', () => {
    expect(visualSize(box, 0)).toEqual([600, 800]);
    expect(visualSize(box, 90)).toEqual([800, 600]);
  });
  it('見た目の左下・右下 → ユーザー空間（各回転）', () => {
    // 回転なし
    expect(visualToUser(box, 0, 0, 0)).toEqual([0, 0]);
    // 90 度（時計回り）: 見た目の左下は元の右下、見た目の右は元の上
    expect(visualToUser(box, 90, 0, 0)).toEqual([600, 0]);
    expect(visualToUser(box, 90, 800, 0)).toEqual([600, 800]);
    expect(visualToUser(box, 90, 0, 600)).toEqual([0, 0]);
    // 180 度
    expect(visualToUser(box, 180, 0, 0)).toEqual([600, 800]);
    // 270 度
    expect(visualToUser(box, 270, 0, 0)).toEqual([0, 800]);
    expect(visualToUser(box, 270, 800, 0)).toEqual([0, 0]);
  });
  it('CropBox の原点がずれていても', () => {
    expect(visualToUser({ x: 10, y: 20, w: 600, h: 800 }, 0, 5, 5)).toEqual([15, 25]);
    expect(visualToUser({ x: 10, y: 20, w: 600, h: 800 }, 90, 0, 0)).toEqual([610, 20]);
  });
  it('文字の角度', () => {
    expect([0, 90, 180, 270, -90].map(textAngle)).toEqual([0, 90, 180, 270, 270]);
  });
  it('四隅の見た目の座標は、ユーザー空間の四隅のどれかになる', () => {
    for (const r of [0, 90, 180, 270]) {
      const [vw, vh] = visualSize(box, r);
      const corners = [
        [0, 0],
        [vw, 0],
        [0, vh],
        [vw, vh],
      ].map(([a, b]) => visualToUser(box, r, a, b).join(','));
      expect(new Set(corners)).toEqual(new Set(['0,0', '600,0', '0,800', '600,800']));
    }
  });
});

describe('ページ番号', () => {
  it('位置', () => {
    expect(numberAnchor(600, 800, 'bottom-center', 20, 10, 30)).toEqual([290, 30]);
    expect(numberAnchor(600, 800, 'top-right', 20, 10, 30)).toEqual([550, 760]);
    expect(numberAnchor(600, 800, 'bottom-left', 20, 10, 30)).toEqual([30, 30]);
  });
  it('書式', () => {
    expect(formatPageNumber('n', 3, 9)).toBe('3');
    expect(formatPageNumber('n/total', 3, 9)).toBe('3 / 9');
    expect(formatPageNumber('-n-', 3, 9)).toBe('- 3 -');
    expect(formatPageNumber('page-n', 3, 9)).toBe('Page 3');
  });
  it('表紙を飛ばす・開始番号', () => {
    expect(planNumbers(3, { start: 1, skipFirst: false, countSkipped: false, format: 'n/total' })).toEqual([
      { index: 0, text: '1 / 3' },
      { index: 1, text: '2 / 3' },
      { index: 2, text: '3 / 3' },
    ]);
    expect(planNumbers(3, { start: 1, skipFirst: true, countSkipped: false, format: 'n/total' })).toEqual([
      { index: 1, text: '1 / 2' },
      { index: 2, text: '2 / 2' },
    ]);
    expect(planNumbers(3, { start: 1, skipFirst: true, countSkipped: true, format: 'n' })).toEqual([
      { index: 1, text: '2' },
      { index: 2, text: '3' },
    ]);
    expect(planNumbers(2, { start: 10, skipFirst: false, countSkipped: false, format: 'n' }).map((x) => x.text)).toEqual(['10', '11']);
  });
});

describe('透かしを中央に置く', () => {
  it('回転なしなら中心から半分ずらす', () => {
    expect(centeredCorner(100, 100, 40, 20, 0)).toEqual([80, 90]);
  });
  it('どの角度でも画像の中心が (cx, cy) になる', () => {
    for (const a of [0, 30, 45, 90, 135, -45]) {
      const [x, y] = centeredCorner(300, 400, 200, 50, a);
      const r = (a * Math.PI) / 180;
      const cx = x + 100 * Math.cos(r) - 25 * Math.sin(r);
      const cy = y + 100 * Math.sin(r) + 25 * Math.cos(r);
      expect(cx).toBeCloseTo(300, 6);
      expect(cy).toBeCloseTo(400, 6);
    }
  });
});
