import type { Context } from 'hono';
import { ApiError } from '../core/errors';
import { getCount, incr } from '../core/store/kv';
import type { Plan } from '../core/store/plans';
import type { AppEnv } from '../types';

export interface Quota {
  limit: number;
  used: number;
  remaining: number;
  /** リセット時刻（epoch 秒） */
  reset: number;
  counterKey: string;
  ttl: number;
}

export function monthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
export function nextMonthEpoch(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000;
}
function nextDayEpoch(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) / 1000;
}

/** 分間レート（固定ウィンドウ）。超過で 429 rate_limited */
export function rateLimit(c: Context<AppEnv>, bucket: string, limit: number): Promise<void> {
  return rateLimitWindow(c, bucket, limit, 60);
}

/** 任意の長さの固定ウィンドウ */
export async function rateLimitWindow(c: Context<AppEnv>, bucket: string, limit: number, windowSec: number): Promise<void> {
  const { kv, now } = c.get('deps');
  const t = now();
  const w = windowSec * 1000;
  const slot = Math.floor(t / w);
  const n = await incr(kv, `rl:${bucket}:${windowSec}:${slot}`, windowSec * 2);
  if (n > limit) {
    const retry = Math.max(1, Math.ceil((w - (t % w)) / 1000));
    throw new ApiError('rate_limited', `リクエストが多すぎます。${retry} 秒後に再試行してください。`, undefined, {
      'Retry-After': String(retry),
    });
  }
}

/** 使用量（キーは月間、デモは IP ごとの日次） */
export async function quotaFor(c: Context<AppEnv>, plan: Plan, keyId: string | null, ip: string): Promise<Quota> {
  const { kv, now } = c.get('deps');
  const t = now();
  let counterKey: string;
  let limit: number;
  let reset: number;
  if (keyId && plan.monthly !== null) {
    counterKey = `usage:${keyId}:${monthKey(t)}`;
    limit = plan.monthly;
    reset = nextMonthEpoch(t);
  } else {
    counterKey = `demo:${ip}:${dayKey(t)}`;
    limit = plan.daily ?? 100;
    reset = nextDayEpoch(t);
  }
  const used = await getCount(kv, counterKey);
  const ttl = Math.max(60, Math.ceil(reset - t / 1000) + 86_400);
  return { limit, used, remaining: Math.max(0, limit - used), reset, counterKey, ttl };
}

/** レンダリング成功後に +1 */
export async function consume(c: Context<AppEnv>, q: Quota): Promise<Quota> {
  const used = await incr(c.get('deps').kv, q.counterKey, q.ttl);
  return { ...q, used, remaining: Math.max(0, q.limit - used) };
}

export function rateHeaders(q: Quota): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(q.limit),
    'X-RateLimit-Remaining': String(q.remaining),
    'X-RateLimit-Reset': String(q.reset),
  };
}

export function dayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** キーごとの使用量の内訳（ダッシュボード用）: 日別の新規レンダリング・キャッシュヒット・エラー、テンプレ別 */
export async function recordUsage(c: Context<AppEnv>, kind: 'render' | 'hit' | 'error', template?: string): Promise<void> {
  const keyId = c.get('keyId');
  if (!keyId) return;
  const { kv, now } = c.get('deps');
  const t = now();
  const day = dayKey(t);
  const TTL40 = 40 * 86_400;
  if (kind === 'render') {
    await incr(kv, `usage:${keyId}:${day}`, TTL40);
    if (template) await incr(kv, `tpl:${keyId}:${monthKey(t)}:${template}`, 62 * 86_400);
  } else if (kind === 'hit') {
    await incr(kv, `hits:${keyId}:${day}`, TTL40);
  } else {
    await incr(kv, `errs:${keyId}:${day}`, TTL40);
  }
}
