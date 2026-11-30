/** KV ストアのインターフェース（MVP は MemoryKV、将来 Workers KV / D1 / Durable Objects に差し替え） */
export interface KVStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  /** prefix で列挙（テスト・管理用） */
  list(prefix: string): Promise<string[]>;
  /**
   * カウンタを +1 して新しい値を返す（原子的）。キーが無い・期限切れなら 1 から始め、ttlSeconds を設定する。
   * 既存のキーの期限は延ばさない（固定ウィンドウのため）。
   */
  incr(key: string, ttlSeconds?: number): Promise<number>;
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
  async incr(key: string, ttlSeconds?: number) {
    // await を挟まずに読み書きする（並行実行でも取りこぼさない）
    const now = this.now();
    const e = this.m.get(key);
    if (!e || (e.exp !== null && e.exp <= now)) {
      this.m.set(key, { v: '1', exp: ttlSeconds ? now + ttlSeconds * 1000 : null });
      return 1;
    }
    const n = Number(e.v) + 1;
    e.v = String(n);
    return n;
  }
  async list(prefix: string) {
    const out: string[] = [];
    for (const k of this.m.keys()) if (k.startsWith(prefix) && (await this.get(k)) !== null) out.push(k);
    return out.sort();
  }
}

/** カウンタを +1 して新しい値を返す */
export function incr(kv: KVStore, key: string, ttlSeconds?: number): Promise<number> {
  return kv.incr(key, ttlSeconds);
}

export async function getCount(kv: KVStore, key: string): Promise<number> {
  return Number((await kv.get(key)) ?? '0');
}
