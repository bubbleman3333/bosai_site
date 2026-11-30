import { saveWithKey } from '../core/keys';
import type { KVStore } from '../core/store/kv';
import type { KeyRecord } from '../core/store/plans';

/** MVP 用のシードキー（README・ドキュメントに記載。公開キー扱い） */
export const SEED_KEYS: Array<{ key: string } & KeyRecord> = [
  { key: 'og_live_free_demo000000000000', id: 'seed-free', plan: 'free', active: true, secret: 'og_sec_freedemo000000000000000000000000' },
  { key: 'og_live_hobby_demo00000000000', id: 'seed-hobby', plan: 'hobby', active: true, secret: 'og_sec_hobbydemo00000000000000000000000' },
  { key: 'og_live_pro_demo0000000000000', id: 'seed-pro', plan: 'pro', active: true, secret: 'og_sec_prodemo0000000000000000000000000' },
];

export async function seedKeys(kv: KVStore): Promise<void> {
  for (const { key, ...rec } of SEED_KEYS) await saveWithKey(kv, key, { requireSignature: false, allowedOrigins: [], createdAt: '2026-11-30T00:00:00.000Z', ...rec });
}
