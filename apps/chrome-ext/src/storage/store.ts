import { DEFAULT_PLATFORMS, DEFAULT_SHIPPING_PRESETS, isPlatformId } from '../core/platforms';
import { normalizeHistory } from '../core/history';
import { MAX_PRICE } from '../core/config';
import type {
  HistoryEntry,
  PlatformConfig,
  Rounding,
  Settings,
  ShippingPreset,
  Waitlist,
} from '../core/types';

/** chrome.storage.StorageArea のうち使う部分だけ（テストでモックしやすくする） */
export interface StorageAreaLike {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
}

export const KEYS = {
  settings: 'settings',
  history: 'history',
  waitlist: 'waitlist',
  pendingPrice: 'pendingPrice',
} as const;

export const CURRENT_SCHEMA_VERSION = 1;

export function defaultSettings(): Settings {
  return {
    schemaVersion: 1,
    plan: 'free',
    platforms: DEFAULT_PLATFORMS.map((p) => ({ ...p })),
    shippingPresets: DEFAULT_SHIPPING_PRESETS.map((p) => ({ ...p })),
    defaultPlatform: 'mercari',
    sellerPaysShipping: true,
  };
}

const ROUNDINGS: Rounding[] = ['floor', 'round', 'ceil'];

function asObject(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function mergePlatforms(raw: unknown): PlatformConfig[] {
  const list = Array.isArray(raw) ? raw : [];
  return DEFAULT_PLATFORMS.map((def) => {
    const saved = asObject(list.find((p) => asObject(p)?.id === def.id));
    if (!saved) return { ...def };
    const permille = saved.feePermille;
    return {
      ...def,
      feePermille:
        typeof permille === 'number' && Number.isInteger(permille) && permille >= 0 && permille <= 1000
          ? permille
          : def.feePermille,
      rounding: ROUNDINGS.includes(saved.rounding as Rounding) ? (saved.rounding as Rounding) : def.rounding,
    };
  });
}

function mergePresets(raw: unknown): ShippingPreset[] {
  if (!Array.isArray(raw)) return DEFAULT_SHIPPING_PRESETS.map((p) => ({ ...p }));
  const out: ShippingPreset[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const p = asObject(item);
    if (!p || typeof p.id !== 'string' || seen.has(p.id)) continue;
    if (typeof p.name !== 'string' || p.name.trim() === '') continue;
    if (typeof p.amount !== 'number' || !Number.isInteger(p.amount) || p.amount < 0 || p.amount > MAX_PRICE) {
      continue;
    }
    const platform = p.platform === 'all' || isPlatformId(p.platform) ? p.platform : 'all';
    seen.add(p.id);
    out.push({
      id: p.id,
      name: p.name,
      amount: p.amount,
      platform,
      builtin: p.builtin === true,
      ...(p.unverified === true ? { unverified: true } : {}),
    });
  }
  return out;
}

/**
 * 将来スキーマを変えたときの移行関数の置き場。
 * 例: if (version < 2) raw = migrateV1toV2(raw);
 */
export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  return raw;
}

/** 保存値と既定値をマージ。欠けた・壊れた値は既定値で埋め、例外を投げない */
export function mergeSettings(raw: unknown): Settings {
  const def = defaultSettings();
  const obj = asObject(raw);
  if (!obj) return def;
  const s = migrate(obj);
  return {
    schemaVersion: 1,
    plan: s.plan === 'pro' ? 'pro' : 'free',
    platforms: mergePlatforms(s.platforms),
    shippingPresets: mergePresets(s.shippingPresets),
    defaultPlatform: isPlatformId(s.defaultPlatform) ? s.defaultPlatform : def.defaultPlatform,
    sellerPaysShipping: typeof s.sellerPaysShipping === 'boolean' ? s.sellerPaysShipping : def.sellerPaysShipping,
  };
}

function normalizeWaitlist(raw: unknown): Waitlist | null {
  const w = asObject(raw);
  if (!w || typeof w.registeredAt !== 'string') return null;
  return {
    email: typeof w.email === 'string' ? w.email : '',
    registeredAt: w.registeredAt,
    source: typeof w.source === 'string' ? w.source : 'footer',
  };
}

export function createStore(local: StorageAreaLike, session?: StorageAreaLike) {
  return {
    async loadSettings(): Promise<Settings> {
      try {
        const r = await local.get(KEYS.settings);
        return mergeSettings(r[KEYS.settings]);
      } catch {
        return defaultSettings();
      }
    },
    async saveSettings(settings: Settings): Promise<void> {
      await local.set({ [KEYS.settings]: mergeSettings(settings) });
    },
    async updateSettings(patch: (s: Settings) => Settings): Promise<Settings> {
      const next = mergeSettings(patch(await this.loadSettings()));
      await local.set({ [KEYS.settings]: next });
      return next;
    },
    /** 料率・送料などを初期値に戻す。プラン・履歴・事前登録は残す */
    async resetSettings(): Promise<Settings> {
      const current = await this.loadSettings();
      const next = { ...defaultSettings(), plan: current.plan };
      await local.set({ [KEYS.settings]: next });
      return next;
    },
    async loadHistory(): Promise<HistoryEntry[]> {
      try {
        const r = await local.get(KEYS.history);
        return normalizeHistory(r[KEYS.history]);
      } catch {
        return [];
      }
    },
    async saveHistory(history: HistoryEntry[]): Promise<void> {
      await local.set({ [KEYS.history]: history });
    },
    async loadWaitlist(): Promise<Waitlist | null> {
      try {
        const r = await local.get(KEYS.waitlist);
        return normalizeWaitlist(r[KEYS.waitlist]);
      } catch {
        return null;
      }
    },
    async saveWaitlist(w: Waitlist): Promise<void> {
      await local.set({ [KEYS.waitlist]: w });
    },
    async setPendingPrice(price: number): Promise<void> {
      await session?.set({ [KEYS.pendingPrice]: price });
    },
    /** 右クリックから渡された金額を取り出して消す */
    async takePendingPrice(): Promise<number | null> {
      if (!session) return null;
      try {
        const r = await session.get(KEYS.pendingPrice);
        const v = r[KEYS.pendingPrice];
        if (v === undefined) return null;
        await session.remove(KEYS.pendingPrice);
        return typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_PRICE ? v : null;
      } catch {
        return null;
      }
    },
  };
}

export type Store = ReturnType<typeof createStore>;
