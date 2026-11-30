import type { FontRegistry } from './core/fonts';
import type { Rasterizer } from './core/rasterizer';
import type { KVStore } from './core/store/kv';
import type { LRU } from './core/store/lru';
import type { KeyRecord, Plan, Plans } from './core/store/plans';
import type { TrustProxy } from './config';

/** 静的ファイルの読み込み（Node では public/ と fontsource、Workers では Assets/R2 に差し替え） */
export type AssetLoader = (path: string) => Promise<{ body: Uint8Array | string; type: string } | null>;

export interface AppDeps {
  kv: KVStore;
  fonts: FontRegistry;
  rasterizer: Rasterizer;
  /** 現在時刻（ms）。テストで注入 */
  now?: () => number;
  plans?: Plans;
  assets?: AssetLoader;
  lru?: LRU;
  /** 転送ヘッダの信用（既定 none: ソケットのアドレスだけを使う） */
  trustProxy?: TrustProxy;
}

export interface ResolvedDeps extends Required<Omit<AppDeps, 'assets'>> {
  assets?: AssetLoader;
  inflight: Map<string, Promise<unknown>>;
}

export type AppEnv = {
  Variables: {
    deps: ResolvedDeps;
    plan: Plan;
    keyId: string | null;
    keyRecord: KeyRecord | null;
    ip: string;
  };
};
