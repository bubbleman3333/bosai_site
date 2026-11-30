import { serve } from '@hono/node-server';
import { createApp } from './app';
import { parseParams } from './core/params';
import { renderPng } from './core/render';
import { templateIds } from './core/templates';
import { MemoryKV } from './core/store/kv';
import { seedKeys } from './data/seed-keys';
import { DEFAULT_PLANS, withOverrides } from './core/store/plans';
import { loadFonts } from './node/fonts';
import { resvgRasterizer } from './node/rasterizer';
import { nodeAssets } from './node/static';

const port = Number(process.env.PORT ?? 8787);
const t0 = performance.now();
const fonts = loadFonts();
const kv = new MemoryKV();
await seedKeys(kv);
// RELAX_LIMITS=1: 開発・E2E 用に分間・日次の上限を 100 倍に（NODE_ENV=production では無視）
const relax = process.env.RELAX_LIMITS === '1' && process.env.NODE_ENV !== 'production';
const plans = relax
  ? withOverrides(Object.fromEntries(Object.values(DEFAULT_PLANS).map((p) => [p.id, { perMinute: p.perMinute * 100, daily: p.daily && p.daily * 100 }])))
  : DEFAULT_PLANS;
const app = createApp({ kv, fonts, rasterizer: resvgRasterizer, assets: nodeAssets, plans });

// ウォームアップ（初回レンダリングはフォント解析で 1 秒近くかかるため、起動時に 1 回描いておく）
await renderPng(parseParams({ title: 'ウォームアップ Warm up', subtitle: 'あ', site: 'a', author: 'a', tag: 'a' }, templateIds()), { fonts, rasterizer: resvgRasterizer }, true);
for (const k of ['serif', 'rounded'] as const) fonts.measurer(k, 700);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Kumihan OG: http://localhost:${info.port}  (fonts loaded in ${Math.round(performance.now() - t0)}ms)`);
});
