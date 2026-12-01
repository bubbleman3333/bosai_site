import LZString from 'lz-string';
import { ALLERGEN_IDS } from '../data/allergens';
import { PICTOGRAM_IDS } from '../data/pictograms';
import { MAX_PARTS } from '../config';
import { normalizeMenu, type Menu } from './menu';
import { normalizeFx } from './fx';

/*
 * QR の URL フラグメントに入れるワイヤ形式。エンコードは常に最新（v2）。
 * 印刷済みの QR を壊さないよう、古い形式（v1）の復元は残し続ける。
 *
 * v1: [1, 店名, 英語店名, [[ja, romaji, en, price(-1=なし), アレルゲンmask, ピクトグラムmask], ...]]
 * v2: [2, 店名, 英語店名, 分割 0|[何枚目, 全何枚], 通貨 0|[基準日, [[通貨, 円/単位], ...]],
 *      [[カテゴリ日本語, 英語], ...（このパートで使うものだけ）],
 *      [[ja, romaji, en, price, アレルゲンmask, ピクトグラムmask, カテゴリ添字(-1=なし)], ...]]
 */
export const WIRE_VERSION = 2;

export interface PartInfo {
  index: number; // 1 始まり
  count: number;
}

export type DecodeResult =
  | { ok: true; menu: Menu; part: PartInfo | null }
  | { ok: false; reason: 'empty' | 'corrupt' | 'version' | 'invalid' };

// ビット演算子は 32bit 符号付きになるため使わず、2 ** n で扱う（29 bit 以上でも安全）
export function toMask(selected: readonly string[], catalog: readonly string[]): number {
  let mask = 0;
  catalog.forEach((id, i) => {
    if (selected.includes(id)) mask += 2 ** i;
  });
  return mask;
}

export function fromMask(mask: unknown, catalog: readonly string[]): string[] {
  if (typeof mask !== 'number' || !Number.isFinite(mask) || mask < 0) return [];
  const m = Math.floor(mask);
  return catalog.filter((_id, i) => Math.floor(m / 2 ** i) % 2 === 1);
}

export function encodeMenu(menu: Menu, part: PartInfo | null = null): string {
  // このパートで使うカテゴリだけを、元の並び順のまま詰め直す
  const used = [...new Set(menu.items.map((it) => it.category).filter((c) => c >= 0 && c < menu.categories.length))].sort((a, b) => a - b);
  const remap = new Map(used.map((c, i) => [c, i]));
  const wire = [
    2,
    menu.shop,
    menu.shopEn,
    part ? [part.index, part.count] : 0,
    menu.fx ? [menu.fx.asOf, menu.fx.rates.map((r) => [r.code, r.yenPerUnit])] : 0,
    used.map((c) => [menu.categories[c].ja, menu.categories[c].en]),
    menu.items.map((it) => [
      it.ja,
      it.romaji,
      it.en,
      it.price === null ? -1 : it.price,
      toMask(it.allergens, ALLERGEN_IDS),
      toMask(it.pictograms, PICTOGRAM_IDS),
      remap.get(it.category) ?? -1,
    ]),
  ];
  return LZString.compressToEncodedURIComponent(JSON.stringify(wire));
}

function decodePart(v: unknown): PartInfo | null {
  if (!Array.isArray(v) || v.length !== 2) return null;
  const [index, count] = v;
  if (!Number.isInteger(index) || !Number.isInteger(count)) return null;
  if (index < 1 || count < 2 || index > count || count > MAX_PARTS) return null;
  return { index, count };
}

function decodeFx(v: unknown): unknown {
  if (!Array.isArray(v) || v.length !== 2 || !Array.isArray(v[1])) return null;
  return {
    asOf: v[0],
    rates: v[1].map((r: unknown) => (Array.isArray(r) ? { code: r[0], yenPerUnit: r[1] } : null)),
  };
}

function itemFromWire(it: unknown, minLen: number): Record<string, unknown> | null {
  if (!Array.isArray(it) || it.length < minLen) return null;
  const [ja, romaji, en, price, am, pm, cat] = it;
  return {
    ja,
    romaji,
    en,
    price: price === -1 ? null : price,
    allergens: fromMask(am, ALLERGEN_IDS),
    pictograms: fromMask(pm, PICTOGRAM_IDS),
    category: minLen >= 7 ? cat : -1,
  };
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

    let raw: Record<string, unknown>;
    let part: PartInfo | null = null;
    if (wire[0] === 1) {
      const [, shop, shopEn, items] = wire;
      if (!Array.isArray(items)) return { ok: false, reason: 'invalid' };
      const objItems = items.map((it) => itemFromWire(it, 6));
      if (objItems.some((x) => x === null)) return { ok: false, reason: 'invalid' };
      raw = { shop, shopEn, items: objItems, categories: [], fx: null };
    } else if (wire[0] === 2) {
      const [, shop, shopEn, partRaw, fxRaw, cats, items] = wire;
      if (!Array.isArray(items) || !Array.isArray(cats)) return { ok: false, reason: 'invalid' };
      const objItems = items.map((it) => itemFromWire(it, 7));
      if (objItems.some((x) => x === null)) return { ok: false, reason: 'invalid' };
      part = decodePart(partRaw);
      raw = {
        shop,
        shopEn,
        items: objItems,
        categories: cats.map((c: unknown) => (Array.isArray(c) ? { ja: c[0], en: c[1] } : null)),
        fx: normalizeFx(decodeFx(fxRaw)),
      };
    } else {
      return { ok: false, reason: 'version' };
    }
    const menu = normalizeMenu(raw);
    if (!menu) return { ok: false, reason: 'invalid' };
    return { ok: true, menu, part };
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
}
