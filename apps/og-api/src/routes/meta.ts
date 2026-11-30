import { Hono } from 'hono';
import { PALETTES } from '../core/palettes';
import { PARAM_SPEC, SIZES } from '../core/params';
import { TEMPLATES } from '../core/templates';
import { plansJson } from '../core/store/plans';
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
      palettes: PALETTES,
      sizes: SIZES,
    },
    200,
    { 'Cache-Control': 'public, max-age=300' },
  ),
);

meta.get('/api/plans', (c) => c.json(plansJson(c.get('deps').plans), 200, { 'Cache-Control': 'public, max-age=300' }));
