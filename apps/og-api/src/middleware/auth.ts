import type { Context, MiddlewareHandler } from 'hono';
import { ApiError } from '../core/errors';
import type { KeyRecord } from '../core/store/plans';
import type { AppEnv } from '../types';

/** クエリ ?key= または Authorization: Bearer からキーを取り出す */
export function extractKey(c: Context<AppEnv>): string | null {
  const q = c.req.query('key');
  if (q) return q.trim();
  const h = c.req.header('authorization');
  const m = h?.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : null;
}

export function clientIp(c: Context<AppEnv>): string {
  // 転送ヘッダは設定で明示したときだけ信用する（偽装でレート制限を回避されないように）
  const trust = c.get('deps').trustProxy;
  if (trust === 'cloudflare') {
    const cf = c.req.header('cf-connecting-ip');
    if (cf) return cf.trim();
  } else if (trust === 'xff') {
    const xff = c.req.header('x-forwarded-for');
    if (xff) return xff.split(',')[0].trim();
  }
  // @hono/node-server は c.env.incoming に IncomingMessage を入れる
  const env = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return env?.incoming?.socket?.remoteAddress ?? 'local';
}

export async function lookupKey(c: Context<AppEnv>, key: string): Promise<KeyRecord> {
  const raw = await c.get('deps').kv.get(`key:${key}`);
  const rec = raw ? (JSON.parse(raw) as KeyRecord) : null;
  if (!rec || !rec.active) throw new ApiError('invalid_key', 'API キーが無効です。', 'key');
  return rec;
}

/** キー解決 → c.set('plan', ...)。キー無しはデモ扱い */
export const auth = (): MiddlewareHandler<AppEnv> => async (c, next) => {
  const deps = c.get('deps');
  c.set('ip', clientIp(c));
  const key = extractKey(c);
  if (!key) {
    c.set('plan', deps.plans.demo);
    c.set('keyId', null);
    c.set('keyRecord', null);
  } else {
    const rec = await lookupKey(c, key);
    c.set('plan', deps.plans[rec.plan]);
    c.set('keyId', rec.id);
    c.set('keyRecord', rec);
  }
  await next();
};
