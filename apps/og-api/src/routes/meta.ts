import { Hono } from 'hono';
import { ApiError } from '../core/errors';
import { PARAM_SPEC, SIZES } from '../core/params';
import { TEMPLATES } from '../core/templates';
import { extractKey, lookupKey } from '../middleware/auth';
import { quotaFor } from '../middleware/limits';
import type { AppEnv } from '../types';

export const meta = new Hono<AppEnv>();

meta.get('/healthz', (c) => c.json({ ok: true }));

meta.get('/api/templates', (c) =>
  c.json(
    {
      templates: TEMPLATES.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        version: t.version,
        defaults: t.defaults,
        supports: t.supports,
      })),
      params: PARAM_SPEC,
      sizes: SIZES,
      plans: Object.values(c.get('deps').plans).map((p) => ({
        id: p.id,
        name: p.name,
        priceJpy: p.priceJpy,
        monthly: p.monthly,
        daily: p.daily,
        perMinute: p.perMinute,
        watermark: p.watermark,
        scale2: p.scale2,
      })),
    },
    200,
    { 'Cache-Control': 'public, max-age=300' },
  ),
);

meta.get('/api/usage', async (c) => {
  const key = extractKey(c);
  if (!key) throw new ApiError('invalid_key', 'key を指定してください。', 'key');
  const rec = await lookupKey(c, key);
  const plan = c.get('deps').plans[rec.plan];
  const q = await quotaFor(c, plan, rec.id, 'n/a');
  return c.json(
    { plan: plan.id, limit: q.limit, used: q.used, remaining: q.remaining, resetAt: new Date(q.reset * 1000).toISOString() },
    200,
    { 'Cache-Control': 'no-store' },
  );
});
