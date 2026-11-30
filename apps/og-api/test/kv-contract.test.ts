import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { MemoryKV, type KVStore } from '../src/core/store/kv';
import { seedKeys } from '../src/data/seed-keys';
import { createNodeAssets } from '../src/node/static';
import { resvgRasterizer } from '../src/node/rasterizer';
import { SqliteKV } from '../src/node/sqlite-kv';
import { FREE_KEY, fonts, q } from './helpers';

const dir = mkdtempSync(join(tmpdir(), 'kumihan-kv-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const drivers: Array<[string, (now: () => number, file?: string) => KVStore & { close?: () => void }]> = [
  ['MemoryKV', (now) => new MemoryKV(now)],
  ['SqliteKV', (now, file) => new SqliteKV(file ?? join(dir, `c-${Math.random()}.sqlite`), now)],
];

for (const [name, make] of drivers) {
  describe(`KVStore 契約: ${name}`, () => {
    const clock = () => {
      const c = { t: 1_800_000_000_000 };
      return { c, now: () => c.t };
    };

    it('get / put / delete', async () => {
      const { now } = clock();
      const kv = make(now);
      expect(await kv.get('a')).toBeNull();
      await kv.put('a', 'x');
      expect(await kv.get('a')).toBe('x');
      await kv.put('a', 'y');
      expect(await kv.get('a')).toBe('y');
      await kv.delete('a');
      expect(await kv.get('a')).toBeNull();
      await kv.delete('nope');
    });

    it('TTL で期限切れ', async () => {
      const { c, now } = clock();
      const kv = make(now);
      await kv.put('t', 'v', { ttlSeconds: 10 });
      c.t += 9_999;
      expect(await kv.get('t')).toBe('v');
      c.t += 1;
      expect(await kv.get('t')).toBeNull();
    });

    it('list は prefix 一致・期限切れを除く・キー順', async () => {
      const { c, now } = clock();
      const kv = make(now);
      await kv.put('p:b', '1');
      await kv.put('p:a', '1');
      await kv.put('p:c', '1', { ttlSeconds: 1 });
      await kv.put('q:a', '1');
      expect(await kv.list('p:')).toEqual(['p:a', 'p:b', 'p:c']);
      c.t += 2000;
      expect(await kv.list('p:')).toEqual(['p:a', 'p:b']);
    });

    it('incr: 無ければ 1、以後 +1、期限は延ばさない、期限切れで 1 から', async () => {
      const { c, now } = clock();
      const kv = make(now);
      expect(await kv.incr('n', 60)).toBe(1);
      expect(await kv.incr('n', 60)).toBe(2);
      c.t += 30_000;
      expect(await kv.incr('n', 60)).toBe(3);
      c.t += 30_000; // 最初の incr から 60 秒 → 期限切れ
      expect(await kv.get('n')).toBeNull();
      expect(await kv.incr('n', 60)).toBe(1);
      // TTL なし
      expect(await kv.incr('forever')).toBe(1);
      c.t += 1e12;
      expect(await kv.incr('forever')).toBe(2);
    });

    it('incr は並行実行でも取りこぼさない', async () => {
      const { now } = clock();
      const kv = make(now);
      await Promise.all(Array.from({ length: 200 }, () => kv.incr('race', 60)));
      expect(await kv.get('race')).toBe('200');
    });
  });
}

describe('SqliteKV 固有', () => {
  it('ファイルを開き直しても値が残る・sweep で期限切れを消す', async () => {
    const c = { t: 1_800_000_000_000 };
    const file = join(dir, 'persist.sqlite');
    const a = new SqliteKV(file, () => c.t);
    await a.put('k', 'v');
    await a.put('e', 'v', { ttlSeconds: 1 });
    await a.incr('n');
    a.close();
    const b = new SqliteKV(file, () => c.t);
    expect(await b.get('k')).toBe('v');
    expect(await b.incr('n')).toBe(2);
    c.t += 5000;
    expect(b.sweep()).toBe(1);
    b.close();
  });

  it('KV_DRIVER=sqlite 相当: 再起動後も使用量が残る', async () => {
    const file = join(dir, 'usage.sqlite');
    const now = () => Date.UTC(2026, 10, 15, 12);
    const boot = async () => {
      const kv = new SqliteKV(file, now);
      await seedKeys(kv);
      const app = createApp({ kv, fonts, rasterizer: resvgRasterizer, assets: createNodeAssets('/nonexistent'), now });
      return { kv, app };
    };
    const first = await boot();
    expect((await first.app.request(`/api/og?${q({ title: '永続化', key: FREE_KEY })}`)).status).toBe(200);
    expect((await (await first.app.request(`/api/usage?key=${FREE_KEY}`)).json()).used).toBe(1);
    first.kv.close();
    const second = await boot();
    expect((await (await second.app.request(`/api/usage?key=${FREE_KEY}`)).json()).used).toBe(1);
    second.kv.close();
  });
});
