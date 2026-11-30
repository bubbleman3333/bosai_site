/**
 * API キーの発行・検索・更新（Node 非依存。API と管理 CLI の両方から使う）。
 * キーは平文で保存せず SHA-256 のハッシュをキーにして保存する（平文は発行時にだけ返す）。
 *
 * KV のレイアウト:
 *   key:{sha256(キー)}  → KeyRecord(JSON)
 *   keyid:{id}          → sha256(キー)
 *   email:{メール}       → id（同一メールは 1 キー）
 */
import { sha256Hex } from './params';
import { randomToken } from './sign';
import type { KVStore } from './store/kv';
import type { KeyRecord, PlanId } from './store/plans';

export const hashKey = (key: string) => sha256Hex(`kumihan-og:${key}`);

export async function findByKey(kv: KVStore, key: string): Promise<KeyRecord | null> {
  if (!key || key.length > 128) return null;
  const raw = await kv.get(`key:${await hashKey(key)}`);
  return raw ? (JSON.parse(raw) as KeyRecord) : null;
}

export async function getById(kv: KVStore, id: string): Promise<{ hash: string; rec: KeyRecord } | null> {
  const hash = await kv.get(`keyid:${id}`);
  if (!hash) return null;
  const raw = await kv.get(`key:${hash}`);
  return raw ? { hash, rec: JSON.parse(raw) as KeyRecord } : null;
}

export async function saveByHash(kv: KVStore, hash: string, rec: KeyRecord): Promise<void> {
  await kv.put(`key:${hash}`, JSON.stringify(rec));
  await kv.put(`keyid:${rec.id}`, hash);
  if (rec.email) await kv.put(`email:${rec.email}`, rec.id);
}

/** 平文キーで保存（シードキーなど、平文が決まっているもの） */
export async function saveWithKey(kv: KVStore, key: string, rec: KeyRecord): Promise<void> {
  await saveByHash(kv, await hashKey(key), rec);
}

export async function findIdByEmail(kv: KVStore, email: string): Promise<string | null> {
  return kv.get(`email:${email.toLowerCase()}`);
}

export const newKey = () => `og_live_${randomToken(24)}`;
export const newSecret = () => `og_sec_${randomToken(32)}`;

export interface Issued {
  key: string;
  secret: string;
  rec: KeyRecord;
}

/** キーを発行する。同じメールのキーがあれば null */
export async function createKey(kv: KVStore, opts: { plan: PlanId; email?: string; now: number }): Promise<Issued | null> {
  const email = opts.email?.toLowerCase();
  if (email && (await findIdByEmail(kv, email))) return null;
  const key = newKey();
  const secret = newSecret();
  const rec: KeyRecord = {
    id: `k_${randomToken(12)}`,
    plan: opts.plan,
    active: true,
    secret,
    requireSignature: false,
    allowedOrigins: [],
    email,
    createdAt: new Date(opts.now).toISOString(),
  };
  await saveWithKey(kv, key, rec);
  return { key, secret, rec };
}

export async function listKeys(kv: KVStore): Promise<KeyRecord[]> {
  const out: KeyRecord[] = [];
  for (const k of await kv.list('key:')) {
    const raw = await kv.get(k);
    if (raw) out.push(JSON.parse(raw) as KeyRecord);
  }
  return out.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id));
}

export async function updateById(kv: KVStore, id: string, patch: Partial<KeyRecord>): Promise<KeyRecord | null> {
  const found = await getById(kv, id);
  if (!found) return null;
  const rec = { ...found.rec, ...patch, id: found.rec.id };
  await saveByHash(kv, found.hash, rec);
  return rec;
}

/** メールアドレスを画面表示用に伏せる（a***@example.com） */
export function maskEmail(email?: string): string | null {
  if (!email) return null;
  const [u, d] = email.split('@');
  return `${u.slice(0, 1)}***@${d}`;
}
