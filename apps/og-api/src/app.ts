import { Hono } from 'hono';
import { ApiError } from './core/errors';
import { LRU } from './core/store/lru';
import { DEFAULT_PLANS } from './core/store/plans';
import { keys } from './routes/keys';
import { meta } from './routes/meta';
import { og } from './routes/og';
import { waitlist } from './routes/waitlist';
import type { AppDeps, AppEnv, ResolvedDeps } from './types';

function errorResponse(e: ApiError): Response {
  return new Response(JSON.stringify(e.toJSON()), {
    status: e.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...e.headers },
  });
}

/** Hono アプリ（Node 非依存。Workers に移しても同じコードが動く） */
export function createApp(deps: AppDeps) {
  const resolved: ResolvedDeps = {
    kv: deps.kv,
    fonts: deps.fonts,
    rasterizer: deps.rasterizer,
    now: deps.now ?? (() => Date.now()),
    plans: deps.plans ?? DEFAULT_PLANS,
    lru: deps.lru ?? new LRU(),
    assets: deps.assets,
    trustProxy: deps.trustProxy ?? 'none',
    inflight: new Map(),
  };

  const app = new Hono<AppEnv>();
  app.use('*', async (c, next) => {
    c.set('deps', resolved);
    await next();
  });

  app.route('/', meta);
  app.route('/', keys);
  app.route('/', og);
  app.route('/', waitlist);

  // 静的ファイル（LP・ドキュメント）
  const serve = (path: string, cache = 'public, max-age=300') => async () => {
    const a = await resolved.assets?.(path);
    if (!a) throw new ApiError('not_found', 'ページが見つかりません。');
    return new Response(a.body as BodyInit, { headers: { 'Content-Type': a.type, 'Cache-Control': cache } });
  };
  app.get('/', (c) => serve('index.html')());
  app.get('/docs', (c) => serve('docs.html')());
  app.get('/dashboard', (c) => serve('dashboard.html')());
  app.get('/assets/*', (c) => serve(c.req.path.slice(1), 'public, max-age=3600')());

  app.notFound(() => errorResponse(new ApiError('not_found', '指定されたパスはありません。')));
  app.onError((err) => {
    if (err instanceof ApiError) return errorResponse(err);
    console.error('[unhandled]', err);
    return errorResponse(new ApiError('render_failed', '内部エラーが発生しました。'));
  });
  return app;
}
