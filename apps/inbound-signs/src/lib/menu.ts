import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';
import { MAX_ITEMS } from '../config';
import { normalizeFx, type Fx } from './fx';

export interface MenuItem {
  ja: string;
  romaji: string;
  en: string;
  price: number | null; // 税込・円、0〜999999 の整数。null は価格非表示
  allergens: string[];
  pictograms: string[];
  category: number; // categories の添字。なしは -1
}

export interface Category {
  ja: string;
  en: string;
}

/** 作成画面で編集するメニュー本体（店名は ShopProfile 側に持つ） */
export interface MenuDoc {
  categories: Category[];
  items: MenuItem[];
  fx: Fx | null;
}

/** QR で運ぶ・閲覧ページで表示するメニュー（店名つき） */
export interface Menu extends MenuDoc {
  shop: string;
  shopEn: string;
}

export const LIMITS = { shop: 40, shopEn: 60, ja: 40, romaji: 60, en: 60, price: 999999, catJa: 20, catEn: 30, categories: 12 } as const;

/** よく使うカテゴリ名の候補 */
export const CATEGORY_PRESETS: Category[] = [
  { ja: '料理', en: 'Food' },
  { ja: 'ドリンク', en: 'Drinks' },
  { ja: 'デザート', en: 'Desserts' },
  { ja: 'おつまみ', en: 'Small Plates' },
  { ja: 'ランチ', en: 'Lunch' },
  { ja: 'セット', en: 'Set Meals' },
];

export function emptyItem(category = -1): MenuItem {
  return { ja: '', romaji: '', en: '', price: null, allergens: [], pictograms: [], category };
}

export function emptyMenuDoc(): MenuDoc {
  return { categories: [], items: [], fx: null };
}

export function emptyMenu(): Menu {
  return { shop: '', shopEn: '', ...emptyMenuDoc() };
}

export function str(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // サロゲートペア（絵文字）を途中で切らないよう、コードポイント単位で切り詰める
  return Array.from(v.trim()).slice(0, max).join('');
}

function price(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > LIMITS.price) return null;
  return v;
}

/** 既知の ID だけを、カタログの順序で重複なく返す */
function ids(v: unknown, known: readonly string[]): string[] {
  if (!Array.isArray(v)) return [];
  const set = new Set(v.filter((x): x is string => typeof x === 'string'));
  return known.filter((id) => set.has(id));
}

export function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** カテゴリを整え、元の添字 → 新しい添字の対応表も返す（捨てたカテゴリは -1） */
function normalizeCategories(v: unknown): { categories: Category[]; remap: number[] } {
  const categories: Category[] = [];
  const remap: number[] = [];
  if (!Array.isArray(v)) return { categories, remap };
  for (const c of v) {
    const cat = isObj(c) ? { ja: str(c.ja, LIMITS.catJa), en: str(c.en, LIMITS.catEn) } : null;
    if (cat && cat.ja !== '' && categories.length < LIMITS.categories) {
      remap.push(categories.length);
      categories.push(cat);
    } else {
      remap.push(-1);
    }
  }
  return { categories, remap };
}

function normalizeItems(v: unknown[], remap: number[]): MenuItem[] | null {
  const items: MenuItem[] = [];
  for (const raw of v.slice(0, MAX_ITEMS)) {
    if (!isObj(raw)) return null;
    const c = raw.category;
    const cat = typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < remap.length ? remap[c] : -1;
    items.push({
      ja: str(raw.ja, LIMITS.ja),
      romaji: str(raw.romaji, LIMITS.romaji),
      en: str(raw.en, LIMITS.en),
      price: price(raw.price),
      allergens: ids(raw.allergens, ALLERGEN_IDS),
      pictograms: ids(raw.pictograms, PICTOGRAM_IDS),
      category: cat,
    });
  }
  return items;
}

/** 作成画面のメニュー本体を整える。型が根本的に合わなければ null */
export function normalizeMenuDoc(input: unknown): MenuDoc | null {
  if (!isObj(input) || !Array.isArray(input.items)) return null;
  const { categories, remap } = normalizeCategories(input.categories);
  const items = normalizeItems(input.items, remap);
  if (!items) return null;
  return { categories, items, fx: normalizeFx(input.fx) };
}

/**
 * 外部から来たデータ（URL・localStorage）を安全な Menu に整える。
 * 型が根本的に合わなければ null。
 */
export function normalizeMenu(input: unknown): Menu | null {
  const doc = normalizeMenuDoc(input);
  if (!doc || !isObj(input)) return null;
  return { shop: str(input.shop, LIMITS.shop), shopEn: str(input.shopEn, LIMITS.shopEn), ...doc };
}
