import { Hono, type Context } from 'hono';
import { ApiError } from '../core/errors';
import { createKey, maskEmail, newSecret, updateById } from '../core/keys';
import { getCount } from '../core/store/kv';
import { hasFeature, type KeyRecord } from '../core/store/plans';
import { clientIp, extractKey, lookupKey } from '../middleware/auth';
import { dayKey, monthKey, quotaFor, rateLimitWindow } from '../middleware/limits';
import type { AppEnv } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST_RE = /^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export const keys = new Hono<AppEnv>();

const noStore = { 'Cache-Control': 'no-store' };

async function me(c: Context<AppEnv>): Promise<KeyRecord> {
  const key = extractKey(c);
  if (!key) throw new ApiError('invalid_key', 'Authorization: Bearer <キー> を指定してください。', 'key');
  return lookupKey(c, key);
}

function view(rec: KeyRecord, c: Context<AppEnv>) {
  const plan = c.get('deps').plans[rec.plan];
  return {
    id: rec.id,
    plan: rec.plan,
    email: maskEmail(rec.email),
    createdAt: rec.createdAt ?? null,
    requireSignature: !!rec.requireSignature,
    allowedOrigins: rec.allowedOrigins ?? [],
    canRestrict: hasFeature(plan, 'signedOnly'),
  };
}

/** Free キーの発行（ローカル版: メール確認なしで即発行。本番はマジックリンク） */
keys.post('/api/keys', async (c) => {
  await rateLimitWindow(c, `keys:${clientIp(c)}`, 5, 3600);
  let body: Record<string, unknown> = {};
  try {
    body = await c.req.json();
  } catch {
    throw new ApiError('invalid_param', 'JSON で { "email": "..." } を送ってください。');
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new ApiError('invalid_param', 'メールアドレスの形式が正しくありません。', 'email');
  }
  const { kv, now } = c.get('deps');
  const issued = await createKey(kv, { plan: 'free', email, now: now() });
  if (!issued) throw new ApiError('key_exists', 'このメールアドレスのキーは発行済みです。', 'email');
  return c.json({ key: issued.key, secret: issued.secret, ...view(issued.rec, c) }, 201, noStore);
});

keys.get('/api/keys/me', async (c) => c.json(view(await me(c), c), 200, noStore));

/** 署名必須・許可ドメインの設定（Pro 以上） */
keys.patch('/api/keys/me', async (c) => {
  const rec = await me(c);
  const plan = c.get('deps').plans[rec.plan];
  let body: Record<string, unknown> = {};
  try {
    body = await c.req.json();
  } catch {
    throw new ApiError('invalid_param', 'JSON で送ってください。');
  }
  const patch: Partial<KeyRecord> = {};
  if ('requireSignature' in body || 'allowedOrigins' in body) {
    if (!hasFeature(plan, 'signedOnly')) throw new ApiError('plan_required', '署名の必須化と許可ドメインは Pro 以上で使えます。');
  }
  if ('requireSignature' in body) {
    if (typeof body.requireSignature !== 'boolean') throw new ApiError('invalid_param', 'requireSignature は true / false です。', 'requireSignature');
    patch.requireSignature = body.requireSignature;
  }
  if ('allowedOrigins' in body) {
    const list = body.allowedOrigins;
    if (!Array.isArray(list) || list.length > 20 || !list.every((h) => typeof h === 'string' && HOST_RE.test(h.trim().toLowerCase()))) {
      throw new ApiError('invalid_param', 'allowedOrigins はホスト名（例: example.com, *.example.com）の配列で、20 個までです。', 'allowedOrigins');
    }
    patch.allowedOrigins = [...new Set(list.map((h: string) => h.trim().toLowerCase()))];
  }
  const updated = await updateById(c.get('deps').kv, rec.id, patch);
  return c.json(view(updated!, c), 200, noStore);
});

/** secret の再発行（旧 secret は即時無効） */
keys.post('/api/keys/me/rotate-secret', async (c) => {
  const rec = await me(c);
  const secret = newSecret();
  await updateById(c.get('deps').kv, rec.id, { secret });
  return c.json({ secret }, 200, noStore);
});

/** 使用量（当月・直近 30 日の日別・テンプレ別・キャッシュ） */
keys.get('/api/usage', async (c) => {
  const rec = await me(c).catch((e) => {
    if (e instanceof ApiError && e.code === 'invalid_key' && !extractKey(c)) {
      throw new ApiError('invalid_key', 'key を指定してください。', 'key');
    }
    throw e;
  });
  const { kv, now, plans } = c.get('deps');
  const plan = plans[rec.plan];
  const q = await quotaFor(c, plan, rec.id, 'n/a');
  const t = now();
  const daily: Array<{ date: string; renders: number; hits: number; errors: number }> = [];
  let hit = 0;
  let miss = 0;
  for (let i = 29; i >= 0; i--) {
    const d = dayKey(t - i * 86_400_000);
    const renders = await getCount(kv, `usage:${rec.id}:${d}`);
    const hits = await getCount(kv, `hits:${rec.id}:${d}`);
    const errors = await getCount(kv, `errs:${rec.id}:${d}`);
    daily.push({ date: d, renders, hits, errors });
    hit += hits;
    miss += renders;
  }
  const byTemplate: Record<string, number> = {};
  const prefix = `tpl:${rec.id}:${monthKey(t)}:`;
  for (const k of await kv.list(prefix)) byTemplate[k.slice(prefix.length)] = await getCount(kv, k);
  return c.json(
    {
      plan: plan.id,
      limit: q.limit,
      used: q.used,
      remaining: q.remaining,
      resetAt: new Date(q.reset * 1000).toISOString(),
      daily,
      byTemplate,
      cache: { hit, miss },
    },
    200,
    noStore,
  );
});

keys.all('/api/keys', () => {
  throw new ApiError('method_not_allowed', '/api/keys は POST のみ対応しています。');
});
