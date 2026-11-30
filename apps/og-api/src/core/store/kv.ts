/** KV ストアのインターフェース（MVP は MemoryKV、将来 Workers KV / D1 / Durable Objects に差し替え） */
export interface KVStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  /** prefix で列挙（テスト・管理用） */
  list(prefix: string): Promise<string[]>;
}

export class MemoryKV implements KVStore {
  private m = new Map<string, { v: string; exp: number | null }>();
  constructor(private readonly now: () => number = () => Date.now()) {}

  async get(key: string) {
    const e = this.m.get(key);
    if (!e) return null;
    if (e.exp !== null && e.exp <= this.now()) {
      this.m.delete(key);
      return null;
    }
    return e.v;
  }
  async put(key: string, value: string, opts: { ttlSeconds?: number } = {}) {
    this.m.set(key, { v: value, exp: opts.ttlSeconds ? this.now() + opts.ttlSeconds * 1000 : null });
  }
  async delete(key: string) {
    this.m.delete(key);
  }
  async list(prefix: string) {
    const out: string[] = [];
    for (const k of this.m.keys()) if (k.startsWith(prefix) && (await this.get(k)) !== null) out.push(k);
    return out;
  }
}

/** カウンタを +1 して新しい値を返す（MemoryKV では十分。本番は原子的な実装に差し替える） */
export async function incr(kv: KVStore, key: string, ttlSeconds?: number): Promise<number> {
  const n = Number((await kv.get(key)) ?? '0') + 1;
  await kv.put(key, String(n), { ttlSeconds });
  return n;
}

export async function getCount(kv: KVStore, key: string): Promise<number> {
  return Number((await kv.get(key)) ?? '0');
}
