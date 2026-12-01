// メニュー編集の純粋関数。品目の配列は常に「カテゴリの並び順 → カテゴリなし」の順に保つ
// （QR の自動分割は品目の順序を保って区切るので、カテゴリごとにまとまっている必要がある）。
import { MAX_ITEMS } from '../config';
import { emptyItem, LIMITS, type Category, type MenuDoc } from './menu';

const groupKey = (cat: number, catCount: number) => (cat >= 0 && cat < catCount ? cat : catCount);

/** カテゴリ順に安定ソートする */
export function sortByCategory(doc: MenuDoc): MenuDoc {
  const n = doc.categories.length;
  const items = doc.items
    .map((it, i) => ({ it, i }))
    .sort((a, b) => groupKey(a.it.category, n) - groupKey(b.it.category, n) || a.i - b.i)
    .map((x) => x.it);
  return { ...doc, items };
}

/** 同じカテゴリ内で前後の品目と入れ替える */
export function moveItem(doc: MenuDoc, index: number, dir: -1 | 1): MenuDoc {
  const cat = doc.items[index]?.category;
  if (cat === undefined) return doc;
  let j = index + dir;
  while (j >= 0 && j < doc.items.length && doc.items[j].category !== cat) j += dir;
  if (j < 0 || j >= doc.items.length) return doc;
  const items = [...doc.items];
  [items[index], items[j]] = [items[j], items[index]];
  return { ...doc, items };
}

export function canMove(doc: MenuDoc, index: number, dir: -1 | 1): boolean {
  return moveItem(doc, index, dir) !== doc;
}

export function addItem(doc: MenuDoc, category = -1): MenuDoc {
  if (doc.items.length >= MAX_ITEMS) return doc;
  return sortByCategory({ ...doc, items: [...doc.items, emptyItem(category)] });
}

export function setItemCategory(doc: MenuDoc, index: number, category: number): MenuDoc {
  const items = doc.items.map((it, i) => (i === index ? { ...it, category } : it));
  return sortByCategory({ ...doc, items });
}

export function addCategory(doc: MenuDoc, cat: Category): MenuDoc {
  if (doc.categories.length >= LIMITS.categories || doc.categories.some((c) => c.ja === cat.ja && cat.ja !== '')) return doc;
  return { ...doc, categories: [...doc.categories, cat] };
}

/** カテゴリを消す。そのカテゴリの品目は「カテゴリなし」へ、後ろの添字は詰める */
export function removeCategory(doc: MenuDoc, index: number): MenuDoc {
  const categories = doc.categories.filter((_, i) => i !== index);
  const items = doc.items.map((it) => ({
    ...it,
    category: it.category === index ? -1 : it.category > index ? it.category - 1 : it.category,
  }));
  return sortByCategory({ ...doc, categories, items });
}

/** カテゴリの並べ替え。品目の添字も付け替える */
export function moveCategory(doc: MenuDoc, index: number, dir: -1 | 1): MenuDoc {
  const j = index + dir;
  if (j < 0 || j >= doc.categories.length) return doc;
  const categories = [...doc.categories];
  [categories[index], categories[j]] = [categories[j], categories[index]];
  const items = doc.items.map((it) => ({ ...it, category: it.category === index ? j : it.category === j ? index : it.category }));
  return sortByCategory({ ...doc, categories, items });
}

export function renameCategory(doc: MenuDoc, index: number, patch: Partial<Category>): MenuDoc {
  return { ...doc, categories: doc.categories.map((c, i) => (i === index ? { ...c, ...patch } : c)) };
}
