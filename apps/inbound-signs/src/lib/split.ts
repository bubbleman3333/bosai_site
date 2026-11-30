import { MAX_PARTS, URL_OK_MAX, URL_WARN_MAX } from '../config';
import { buildShareUrl } from './shareUrl';
import type { PartInfo } from './codec';
import type { Menu } from './menu';

export interface MenuPart {
  menu: Menu; // このパートの品目だけを持つ（店名・通貨・カテゴリ表は共通）
  part: PartInfo | null; // 単独なら null
  url: string;
  firstCategory: string; // ラベル用（そのパートの先頭品目のカテゴリ名。なしは空）
  oversize: boolean; // 1 品だけで目標を超えたパート
}

export type SplitResult =
  | { ok: true; parts: MenuPart[] }
  | { ok: false; reason: 'too-many-parts'; partCount: number }
  | { ok: false; reason: 'item-too-long'; itemIndex: number; length: number };

const PROBE: PartInfo = { index: 1, count: 2 }; // 分割時の URL 長の見積もり用（桁数は 1〜6 で同じ）

function sliceMenu(menu: Menu, from: number, to: number): Menu {
  return { ...menu, items: menu.items.slice(from, to) };
}

/**
 * 1 つの QR の URL が target 以内になるよう、品目の順序を保ったまま前から詰めて分割する。
 * 決定的（同じ入力なら同じ結果）。
 */
export function splitMenu(menu: Menu, baseUrl: string, target = URL_OK_MAX): SplitResult {
  const whole = buildShareUrl(menu, baseUrl);
  if (whole.length <= target || menu.items.length <= 1) {
    return { ok: true, parts: [{ menu, part: null, url: whole, firstCategory: catName(menu, 0), oversize: whole.length > target }] };
  }

  const n = menu.items.length;
  const fits = (from: number, to: number) => buildShareUrl(sliceMenu(menu, from, to), baseUrl, PROBE).length <= target;
  const ranges: [number, number, boolean][] = [];
  let start = 0;
  while (start < n) {
    let end = start;
    while (end < n && fits(start, end + 1)) end++;
    if (end === start) {
      // 1 品だけで目標を超える。単独のパートにする（URL_WARN_MAX も超えるなら長すぎ）
      const len = buildShareUrl(sliceMenu(menu, start, start + 1), baseUrl, PROBE).length;
      if (len > URL_WARN_MAX) return { ok: false, reason: 'item-too-long', itemIndex: start, length: len };
      ranges.push([start, start + 1, true]);
      start += 1;
      continue;
    }
    if (end < n) {
      // 後半にカテゴリの境目があれば、そこで区切り直す（カテゴリが QR をまたがないように）
      const half = start + (end - start) / 2;
      for (let k = end; k > half; k--) {
        if (menu.items[k].category !== menu.items[k - 1].category) {
          end = k;
          break;
        }
      }
    }
    ranges.push([start, end, false]);
    start = end;
  }

  if (ranges.length > MAX_PARTS) return { ok: false, reason: 'too-many-parts', partCount: ranges.length };
  const count = ranges.length;
  return {
    ok: true,
    parts: ranges.map(([from, to, oversize], i) => {
      const part = { index: i + 1, count };
      const pm = sliceMenu(menu, from, to);
      return { menu: pm, part, url: buildShareUrl(pm, baseUrl, part), firstCategory: catName(pm, 0), oversize };
    }),
  };
}

function catName(menu: Menu, itemIndex: number): string {
  const c = menu.items[itemIndex]?.category ?? -1;
  return c >= 0 ? menu.categories[c]?.ja ?? '' : '';
}
