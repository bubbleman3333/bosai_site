import { Hono, type MiddlewareHandler } from 'hono';
import { ApiError } from '../core/errors';
import { hasFeature } from '../core/store/plans';
import { cacheKey, checkRawQuery, parseParams } from '../core/params';
import { layout, renderPng, type RenderResult } from '../core/render';
import { getTemplate, templateIds } from '../core/templates';
import { auth } from '../middleware/auth';
import { consume, quotaFor, rateHeaders, rateLimit, recordUsage } from '../middleware/limits';
import { checkSignature } from '../middleware/signature';
import type { AppEnv } from '../types';

export const LONG_CACHE = 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800';
export const DEMO_CACHE = 'public, max-age=3600';

export const og = new Hono<AppEnv>();

/** exp 付きは残り秒数より長くキャッシュさせない */
export function cacheControl(watermark: boolean, exp: number | null, nowMs: number): string {
  if (exp === null) return watermark ? DEMO_CACHE : LONG_CACHE;
  const left = Math.max(0, Math.floor(exp - nowMs / 1000));
  const max = Math.min(watermark ? 3600 : 86400, left);
  return `public, max-age=${max}, s-maxage=${max}`;
}

/** 組版結果をヘッダで返す（X-OG-Lines: 行数、X-OG-Layout: 行の配列を JSON にして % エンコード） */
function layoutHeaders(lines: string[], adjusted: string[] = []): Record<string, string> {
  return {
    'X-OG-Lines': String(lines.length),
    'X-OG-Layout': encodeURIComponent(JSON.stringify(lines)),
    ...(adjusted.length ? { 'X-OG-Adjusted': adjusted.join(',') } : {}),
  };
}

/** キーごとのエラー件数（ダッシュボード用） */
const countErrors = (): MiddlewareHandler<AppEnv> => async (c, next) => {
  await next();
  if (c.res.status >= 400) await recordUsage(c, 'error');
};

og.get('/api/og', auth(), countErrors(), async (c) => {
  const deps = c.get('deps');
  const plan = c.get('plan');
  const keyId = c.get('keyId');
  const ip = c.get('ip');
  const sig = await checkSignature(c);
  // 分間レートは「新規レンダリング」と debug に掛ける（キャッシュヒット・304 は安価なので対象外）。署名済みは 2 倍
  const limitRate = () => rateLimit(c, keyId ?? `ip:${ip}`, plan.perMinute * (sig.signed ? 2 : 1));

  checkRawQuery(c.req.url);
  const p = parseParams(c.req.query(), templateIds());
  if (p.scale === 2 && !hasFeature(plan, 'scale2')) {
    throw new ApiError('plan_required', 'scale=2 は Hobby 以上のプランで使えます。', 'scale');
  }
  if (p.naive && plan.id !== 'demo') p.naive = false; // 比較用の隠しパラメータはデモのみ
  const tpl = getTemplate(p.template)!;

  if (p.debug) {
    await limitRate();
    const { ctx } = layout(p, deps.fonts);
    return c.json(
      {
        template: tpl.id,
        canvas: ctx.canvas,
        title: { fontSize: ctx.title.fontSize, lineHeight: ctx.title.lineHeight, lines: ctx.title.lines, widths: ctx.title.widths, truncated: ctx.title.truncated },
        subtitle: ctx.subtitle
          ? { fontSize: ctx.subtitle.fontSize, lines: ctx.subtitle.lines, widths: ctx.subtitle.widths, truncated: ctx.subtitle.truncated }
          : null,
        resolved: ctx.r,
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  }

  const key = await cacheKey(p, tpl.version, plan.watermark);
  const etag = `"${key.slice(0, 16)}"`;
  let quota = await quotaFor(c, plan, keyId, ip);
  const base: Record<string, string> = {
    ETag: etag,
    'Cache-Control': cacheControl(plan.watermark, sig.exp, deps.now()),
  };

  const inm = c.req.header('if-none-match');
  if (inm && inm.split(',').some((t) => t.trim().replace(/^W\//, '') === etag)) {
    await recordUsage(c, 'hit');
    return c.body(null, 304, { ...base, ...rateHeaders(quota) });
  }

  const hit = deps.lru.get(key);
  if (hit) {
    await recordUsage(c, 'hit');
    return c.body(hit.png as Uint8Array<ArrayBuffer>, 200, {
      ...base,
      ...rateHeaders(quota),
      'Content-Type': 'image/png',
      'X-OG-Cache': 'HIT',
      'X-OG-Render-Ms': '0',
      'X-OG-Font-Size': String(hit.fontSize),
      ...layoutHeaders(hit.lines, hit.adjusted),
    });
  }

  await limitRate();
  if (quota.remaining <= 0) {
    throw new ApiError(
      'quota_exceeded',
      plan.id === 'demo'
        ? 'デモの 1 日あたりの上限に達しました。無料の API キーをお使いください。'
        : '今月の上限枚数に達しました。プランの変更をご検討ください。',
      undefined,
      rateHeaders(quota),
    );
  }

  // 同じキャッシュキーの同時レンダリングは 1 本にまとめる
  let job = deps.inflight.get(key) as Promise<RenderResult> | undefined;
  if (!job) {
    job = renderPng(p, deps, plan.watermark).finally(() => deps.inflight.delete(key));
    deps.inflight.set(key, job);
  }
  let r: RenderResult;
  try {
    r = await job;
  } catch (e) {
    console.error('[render_failed]', e);
    throw new ApiError('render_failed', '画像の生成に失敗しました。');
  }
  deps.lru.set(key, { png: r.png, fontSize: r.fontSize, ms: r.ms, lines: r.lines, adjusted: r.adjusted });
  quota = await consume(c, quota);
  await recordUsage(c, 'render', p.template);

  return c.body(r.png as Uint8Array<ArrayBuffer>, 200, {
    ...base,
    ...rateHeaders(quota),
    'Content-Type': 'image/png',
    'X-OG-Cache': 'MISS',
    'X-OG-Render-Ms': String(r.ms),
    'X-OG-Font-Size': String(r.fontSize),
    ...layoutHeaders(r.lines, r.adjusted),
  });
});

og.all('/api/og', () => {
  throw new ApiError('method_not_allowed', '/api/og は GET と HEAD のみ対応しています。');
});
