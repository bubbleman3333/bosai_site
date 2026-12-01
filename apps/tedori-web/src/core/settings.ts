/** 利用者の設定（料率・端数・送料の上書き・既定の出品先）。端末の localStorage にだけ保存する */
import { DEFAULT_PLATFORMS, PLATFORM_IDS } from './config.ts';
import type { ShippingOverrides } from './shipping.ts';
import type { PlatformConfig, PlatformId, Rounding } from './types.ts';

export interface Settings {
  v: 1;
  fees: Partial<Record<PlatformId, number>>;
  rounding: Partial<Record<PlatformId, Rounding>>;
  ship: ShippingOverrides;
  defaultPf: PlatformId;
  sellerPays: boolean;
}

export const DEFAULT_SETTINGS: Settings = { v: 1, fees: {}, rounding: {}, ship: {}, defaultPf: 'mercari', sellerPays: true };

export const isPlatformId = (v: unknown): v is PlatformId => typeof v === 'string' && (PLATFORM_IDS as string[]).includes(v);
const isRounding = (v: unknown): v is Rounding => v === 'floor' || v === 'round' || v === 'ceil';
const isPermille = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1000;

/** 保存されていた値を検査してそろえる（壊れた値は初期値に戻す） */
export function sanitizeSettings(raw: unknown): Settings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const fees: Settings['fees'] = {};
  const rounding: Settings['rounding'] = {};
  const ship: ShippingOverrides = {};
  const f = (o.fees ?? {}) as Record<string, unknown>;
  const r = (o.rounding ?? {}) as Record<string, unknown>;
  for (const id of PLATFORM_IDS) {
    if (isPermille(f[id])) fees[id] = f[id] as number;
    if (isRounding(r[id])) rounding[id] = r[id] as Rounding;
  }
  const s = (o.ship ?? {}) as Record<string, unknown>;
  for (const [k, v] of Object.entries(s)) {
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100_000) ship[k] = v;
  }
  return {
    v: 1,
    fees,
    rounding,
    ship,
    defaultPf: isPlatformId(o.defaultPf) ? o.defaultPf : 'mercari',
    sellerPays: typeof o.sellerPays === 'boolean' ? o.sellerPays : true,
  };
}

/** 初期値に設定を重ねた、計算に使う出品先の一覧 */
export function effectivePlatforms(s: Settings): PlatformConfig[] {
  return DEFAULT_PLATFORMS.map((p) => ({ ...p, feePermille: s.fees[p.id] ?? p.feePermille, rounding: s.rounding[p.id] ?? p.rounding }));
}

export const platformOf = (list: PlatformConfig[], id: PlatformId) => list.find((p) => p.id === id) ?? list[0];
