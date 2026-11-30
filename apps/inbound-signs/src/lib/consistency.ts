// 品目の表示の矛盾チェック。保存は止めず、作成画面に注意として出すだけ。
import type { MenuItem } from './menu';

export interface Warning {
  code: 'vegan-animal' | 'vegetarian-meat' | 'veg-pictogram' | 'no-pork' | 'no-alcohol';
  message: string;
}

/** 動物性のアレルゲン（vegan と矛盾） */
const ANIMAL = ['shrimp', 'crab', 'egg', 'milk', 'abalone', 'squid', 'salmon-roe', 'salmon', 'mackerel', 'beef', 'chicken', 'pork', 'gelatin'];
/** 肉・魚介のアレルゲン（vegetarian と矛盾） */
const MEAT_FISH = ['shrimp', 'crab', 'abalone', 'squid', 'salmon-roe', 'salmon', 'mackerel', 'beef', 'chicken', 'pork', 'gelatin'];
/** 肉・魚介を示すピクトグラム */
const MEAT_PICTOS = ['pork', 'beef', 'seafood-stock'];

/**
 * 矛盾する組み合わせを返す。
 * vegan があるのに vegetarian がないのは矛盾ではない（仕様。注意は出さない）。
 */
export function checkItem(item: Pick<MenuItem, 'allergens' | 'pictograms'>): Warning[] {
  const a = new Set(item.allergens);
  const p = new Set(item.pictograms);
  const out: Warning[] = [];
  if (p.has('vegan') && ANIMAL.some((x) => a.has(x))) {
    out.push({ code: 'vegan-animal', message: '「動物性食材を使っていません」と、動物性のアレルゲンが同時に選ばれています。' });
  }
  if (p.has('vegetarian') && MEAT_FISH.some((x) => a.has(x))) {
    out.push({ code: 'vegetarian-meat', message: '「肉・魚を使っていません」と、肉・魚介のアレルゲンが同時に選ばれています。' });
  }
  if ((p.has('vegan') || p.has('vegetarian')) && MEAT_PICTOS.some((x) => p.has(x))) {
    out.push({ code: 'veg-pictogram', message: '「肉・魚を使っていません」「動物性食材を使っていません」と、豚肉・牛肉・魚介だしの表示が同時に選ばれています。' });
  }
  if (p.has('no-pork') && (a.has('pork') || p.has('pork'))) {
    out.push({ code: 'no-pork', message: '「豚肉・豚由来の食材を使っていません」と、豚肉が同時に選ばれています。' });
  }
  if (p.has('no-alcohol') && p.has('alcohol')) {
    out.push({ code: 'no-alcohol', message: '「アルコールを使っていません」と「アルコールを使用」が同時に選ばれています。' });
  }
  return out;
}
