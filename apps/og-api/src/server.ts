import { join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { ConfigError, loadConfig } from './config';
import { parseParams } from './core/params';
import { renderPng } from './core/render';
import { MemoryKV, type KVStore } from './core/store/kv';
import { LRU } from './core/store/lru';
import { DEFAULT_PLANS, withOverrides } from './core/store/plans';
import { templateIds } from './core/templates';
import { seedKeys } from './data/seed-keys';
import { loadFonts } from './node/fonts';
import { appRoot } from './node/paths';
import { resvgRasterizer } from './node/rasterizer';
import { SqliteKV } from './node/sqlite-kv';
import { createNodeAssets } from './node/static';

let config;
try {
  config = loadConfig(process.env);
} catch (e) {
  if (e instanceof ConfigError) {
    console.error(`[config] ${e.message}`);
    process.exit(1);
  }
  throw e;
}

const t0 = performance.now();
const root = appRoot();
const fonts = loadFonts();

let kv: KVStore;
if (config.kvDriver === 'sqlite') {
  const s = new SqliteKV(join(resolve(root, config.dataDir), 'kumihan-og.sqlite'));
  s.startSweeper();
  kv = s;
} else {
  kv = new MemoryKV();
}
if (config.seedDemoKeys) await seedKeys(kv);

// RELAX_LIMITS=1: 開発・E2E 用に分間・日次の上限を 100 倍に（本番では無効）
const plans = config.relaxLimits
  ? withOverrides(Object.fromEntries(Object.values(DEFAULT_PLANS).map((p) => [p.id, { perMinute: p.perMinute * 100, daily: p.daily && p.daily * 100 }])))
  : DEFAULT_PLANS;

const app = createApp({
  kv,
  fonts,
  rasterizer: resvgRasterizer,
  assets: createNodeAssets(join(root, 'public')),
  plans,
  lru: new LRU(200, config.pngCacheMb * 1024 * 1024),
  trustProxy: config.trustProxy,
});

// ウォームアップ（初回レンダリングはフォント解析で 1 秒近くかかるため、起動時に 1 回描いておく）
await renderPng(parseParams({ title: 'ウォームアップ Warm up', subtitle: 'あ', site: 'a', author: 'a', tag: 'a' }, templateIds()), { fonts, rasterizer: resvgRasterizer }, true);
for (const k of ['serif', 'rounded'] as const) fonts.measurer(k, 700);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(
    `Kumihan OG: http://localhost:${info.port}  (${config.production ? 'production' : 'development'}, kv=${config.kvDriver}, ready in ${Math.round(performance.now() - t0)}ms)`,
  );
});
