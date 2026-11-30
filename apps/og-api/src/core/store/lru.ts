/** PNG キャッシュ（件数と合計バイト数の両方で上限を持つ LRU） */
export interface CacheEntry {
  png: Uint8Array;
  fontSize: number;
  ms: number;
  /** タイトルの行（X-OG-Layout 用） */
  lines: string[];
  adjusted?: string[];
}

export class LRU {
  private m = new Map<string, CacheEntry>();
  private bytes = 0;
  constructor(
    private readonly maxEntries = 200,
    private readonly maxBytes = 64 * 1024 * 1024,
  ) {}

  get(key: string): CacheEntry | undefined {
    const e = this.m.get(key);
    if (!e) return undefined;
    this.m.delete(key);
    this.m.set(key, e);
    return e;
  }

  set(key: string, e: CacheEntry) {
    const old = this.m.get(key);
    if (old) {
      this.bytes -= old.png.byteLength;
      this.m.delete(key);
    }
    this.m.set(key, e);
    this.bytes += e.png.byteLength;
    while (this.m.size > this.maxEntries || this.bytes > this.maxBytes) {
      const oldest = this.m.keys().next().value as string;
      this.bytes -= this.m.get(oldest)!.png.byteLength;
      this.m.delete(oldest);
    }
  }

  get size() {
    return this.m.size;
  }
}
