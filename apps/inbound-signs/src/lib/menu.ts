import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';
import { MAX_ITEMS } from '../config';

export interface MenuItem {
  ja: string;
  romaji: string;
  en: string;
  price: number | null; // 税込・円、0〜999999 の整数。null は価格非表示
  allergens: string[];
  pictograms: string[];
}

export interface Menu {
  shop: string;
  shopEn: string;
  items: MenuItem[];
}

export const LIMITS = { shop: 40, shopEn: 60, ja: 40, romaji: 60, en: 60, price: 999999 } as const;

export function emptyItem(): MenuItem {
  return { ja: '', romaji: '', en: '', price: null, allergens: [], pictograms: [] };
}

export function emptyMenu(): Menu {
  return { shop: '', shopEn: '', items: [] };
}

function str(v: unknown, max: number): string {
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

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * 外部から来たデータ（URL・localStorage）を安全な Menu に整える。
 * 型が根本的に合わなければ null。
 */
export function normalizeMenu(input: unknown): Menu | null {
  if (!isObj(input)) return null;
  if (!Array.isArray(input.items)) return null;
  const items: MenuItem[] = [];
  for (const raw of input.items.slice(0, MAX_ITEMS)) {
    if (!isObj(raw)) return null;
    items.push({
      ja: str(raw.ja, LIMITS.ja),
      romaji: str(raw.romaji, LIMITS.romaji),
      en: str(raw.en, LIMITS.en),
      price: price(raw.price),
      allergens: ids(raw.allergens, ALLERGEN_IDS),
      pictograms: ids(raw.pictograms, PICTOGRAM_IDS),
    });
  }
  return { shop: str(input.shop, LIMITS.shop), shopEn: str(input.shopEn, LIMITS.shopEn), items };
}
