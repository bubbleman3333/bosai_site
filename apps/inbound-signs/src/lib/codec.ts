import LZString from 'lz-string';
import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';
import { normalizeMenu, type Menu } from './menu';

export const WIRE_VERSION = 1;

type WireItem = [ja: string, romaji: string, en: string, price: number, allergenMask: number, pictogramMask: number];
type WireV1 = [version: 1, shop: string, shopEn: string, items: WireItem[]];

export type DecodeResult =
  | { ok: true; menu: Menu }
  | { ok: false; reason: 'empty' | 'corrupt' | 'version' | 'invalid' };

// ビット演算子は 32bit 符号付きになるため使わず、2 ** n で扱う（29 bit 以上でも安全）
export function toMask(selected: readonly string[], catalog: readonly string[]): number {
  let mask = 0;
  catalog.forEach((id, i) => {
    if (selected.includes(id)) mask += 2 ** i;
  });
  return mask;
}

export function fromMask(mask: number, catalog: readonly string[]): string[] {
  if (typeof mask !== 'number' || !Number.isFinite(mask) || mask < 0) return [];
  const m = Math.floor(mask);
  return catalog.filter((_id, i) => Math.floor(m / 2 ** i) % 2 === 1);
}

export function encodeMenu(menu: Menu): string {
  const wire: WireV1 = [
    1,
    menu.shop,
    menu.shopEn,
    menu.items.map((it) => [
      it.ja,
      it.romaji,
      it.en,
      it.price === null ? -1 : it.price,
      toMask(it.allergens, ALLERGEN_IDS),
      toMask(it.pictograms, PICTOGRAM_IDS),
    ]),
  ];
  return LZString.compressToEncodedURIComponent(JSON.stringify(wire));
}

export function decodeMenu(payload: string): DecodeResult {
  try {
    if (typeof payload !== 'string' || payload.length === 0) return { ok: false, reason: 'empty' };
    const json = LZString.decompressFromEncodedURIComponent(payload);
    if (!json) return { ok: false, reason: 'corrupt' };
    let wire: unknown;
    try {
      wire = JSON.parse(json);
    } catch {
      return { ok: false, reason: 'corrupt' };
    }
    if (!Array.isArray(wire)) return { ok: false, reason: 'corrupt' };
    if (wire[0] !== WIRE_VERSION) return { ok: false, reason: 'version' };
    const [, shop, shopEn, items] = wire;
    if (!Array.isArray(items)) return { ok: false, reason: 'invalid' };
    const objItems: unknown[] = [];
    for (const it of items) {
      if (!Array.isArray(it) || it.length < 6) return { ok: false, reason: 'invalid' };
      const [ja, romaji, en, price, am, pm] = it;
      objItems.push({
        ja,
        romaji,
        en,
        price: price === -1 ? null : price,
        allergens: fromMask(am, ALLERGEN_IDS),
        pictograms: fromMask(pm, PICTOGRAM_IDS),
      });
    }
    const menu = normalizeMenu({ shop, shopEn, items: objItems });
    if (!menu) return { ok: false, reason: 'invalid' };
    return { ok: true, menu };
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
}
