import { Hono } from 'hono';
import { ApiError } from '../core/errors';
import { clientIp } from '../middleware/auth';
import { rateLimit } from '../middleware/limits';
import type { AppEnv } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLANS = ['hobby', 'pro', 'business'];

export const waitlist = new Hono<AppEnv>();

waitlist.post('/api/waitlist', async (c) => {
  await rateLimit(c, `wl:${clientIp(c)}`, 5);
  let body: Record<string, unknown> = {};
  const ct = c.req.header('content-type') ?? '';
  try {
    body = ct.includes('application/json') ? await c.req.json() : ((await c.req.parseBody()) as Record<string, unknown>);
  } catch {
    throw new ApiError('invalid_param', 'リクエスト本文を読み取れませんでした（JSON を送ってください）。');
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  const plan = String(body.plan ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new ApiError('invalid_param', 'メールアドレスの形式が正しくありません。', 'email');
  }
  if (!PLANS.includes(plan)) throw new ApiError('invalid_param', `plan は ${PLANS.join(' / ')} のいずれかです。`, 'plan');
  const { kv, now } = c.get('deps');
  await kv.put(`waitlist:${email}`, JSON.stringify({ email, plan, at: new Date(now()).toISOString() }));
  return c.json({ ok: true }, 200, { 'Cache-Control': 'no-store' });
});

waitlist.all('/api/waitlist', () => {
  throw new ApiError('method_not_allowed', '/api/waitlist は POST のみ対応しています。');
});
