import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { KVStore } from '../core/store/kv';

/**
 * SQLite 版の KVStore（Node 22 内蔵の node:sqlite。追加のネイティブ依存なし）。
 * カウンタは INSERT … ON CONFLICT DO UPDATE で原子的に増やす。期限切れは 10 分ごとに掃除。
 */
export class SqliteKV implements KVStore {
  private db: DatabaseSync;
  private st: Record<'get' | 'put' | 'del' | 'list' | 'incr' | 'sweep', StatementSync>;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    file: string,
    private readonly now: () => number = () => Date.now(),
  ) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires_at INTEGER);
      CREATE INDEX IF NOT EXISTS kv_expires ON kv(expires_at) WHERE expires_at IS NOT NULL;
    `);
    this.st = {
      get: this.db.prepare('SELECT value, expires_at FROM kv WHERE key = ?'),
      put: this.db.prepare('INSERT INTO kv (key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at'),
      del: this.db.prepare('DELETE FROM kv WHERE key = ?'),
      list: this.db.prepare('SELECT key FROM kv WHERE key >= ? AND key < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY key'),
      incr: this.db.prepare(`
        INSERT INTO kv (key, value, expires_at) VALUES (?1, '1', ?2)
        ON CONFLICT(key) DO UPDATE SET
          value = CASE WHEN kv.expires_at IS NOT NULL AND kv.expires_at <= ?3 THEN '1' ELSE CAST(CAST(kv.value AS INTEGER) + 1 AS TEXT) END,
          expires_at = CASE WHEN kv.expires_at IS NOT NULL AND kv.expires_at <= ?3 THEN excluded.expires_at ELSE kv.expires_at END
        RETURNING value`),
      sweep: this.db.prepare('DELETE FROM kv WHERE expires_at IS NOT NULL AND expires_at <= ?'),
    };
  }

  /** 期限切れの掃除を定期実行する（プロセス終了を妨げない） */
  startSweeper(intervalMs = 10 * 60 * 1000): void {
    this.timer = setInterval(() => this.sweep(), intervalMs);
    this.timer.unref();
  }

  sweep(): number {
    return Number(this.st.sweep.run(this.now()).changes);
  }

  close(): void {
    if (this.timer) clearInterval(this.timer);
    this.db.close();
  }

  private exp(ttlSeconds?: number): number | null {
    return ttlSeconds ? this.now() + ttlSeconds * 1000 : null;
  }

  async get(key: string) {
    const row = this.st.get.get(key) as { value: string; expires_at: number | null } | undefined;
    if (!row) return null;
    if (row.expires_at !== null && row.expires_at <= this.now()) {
      this.st.del.run(key);
      return null;
    }
    return row.value;
  }

  async put(key: string, value: string, opts: { ttlSeconds?: number } = {}) {
    this.st.put.run(key, value, this.exp(opts.ttlSeconds));
  }

  async delete(key: string) {
    this.st.del.run(key);
  }

  async list(prefix: string) {
    const rows = this.st.list.all(prefix, prefix + '￿', this.now()) as Array<{ key: string }>;
    return rows.map((r) => r.key);
  }

  async incr(key: string, ttlSeconds?: number) {
    const row = this.st.incr.get(key, this.exp(ttlSeconds), this.now()) as { value: string };
    return Number(row.value);
  }
}
