/** 送料の一覧（初期値＋設定の上書き）と、各社の同じ大きさの配送方法の取り出し */
import { DEFAULT_SHIPPING } from './config.ts';
import type { PlatformId, ShippingMethod } from './types.ts';

export type ShippingOverrides = Record<string, number>;

/** 設定で金額を直したものは「要確認」の印を外す（利用者が自分で確かめた値として扱う） */
export function effectiveShipping(overrides: ShippingOverrides = {}, base: ShippingMethod[] = DEFAULT_SHIPPING): ShippingMethod[] {
  return base.map((s) => {
    const v = overrides[s.id];
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? { ...s, amount: v, unverified: false } : s;
  });
}

export function methodsFor(list: ShippingMethod[], platform: PlatformId): ShippingMethod[] {
  return list.filter((s) => s.platform === platform);
}

export function findMethod(list: ShippingMethod[], id: string): ShippingMethod | undefined {
  return list.find((s) => s.id === id);
}

/** ある配送方法と同じ大きさ（kind）の、別のサービスの配送方法。無ければ undefined */
export function equivalentMethod(list: ShippingMethod[], method: ShippingMethod | undefined, platform: PlatformId): ShippingMethod | undefined {
  if (!method) return undefined;
  if (method.platform === platform) return method;
  return list.find((s) => s.platform === platform && s.kind === method.kind);
}

/** 安い順（同額は名前順） */
export function sortByAmount(list: ShippingMethod[]): ShippingMethod[] {
  return [...list].sort((a, b) => a.amount - b.amount || a.name.localeCompare(b.name, 'ja'));
}

/** サービスごとにまとめる（select の optgroup 用） */
export function groupByService(list: ShippingMethod[]): { service: string; items: ShippingMethod[] }[] {
  const out: { service: string; items: ShippingMethod[] }[] = [];
  for (const s of list) {
    const g = out.find((x) => x.service === s.service);
    if (g) g.items.push(s);
    else out.push({ service: s.service, items: [s] });
  }
  return out;
}
