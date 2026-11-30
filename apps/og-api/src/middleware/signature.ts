import type { Context } from 'hono';
import { ApiError } from '../core/errors';
import { verifySignature } from '../core/sign';
import { hasFeature } from '../core/store/plans';
import type { AppEnv } from '../types';

export interface SignatureResult {
  signed: boolean;
  /** exp（UNIX 秒）。署名済みで指定があるときだけ */
  exp: number | null;
}

function rawQuery(url: string): string {
  const i = url.indexOf('?');
  return i < 0 ? '' : url.slice(i + 1).split('#')[0];
}

/** ホスト名が許可リストに一致するか（`*.example.com` はサブドメインも含めて一致） */
export function hostAllowed(host: string, allowed: string[]): boolean {
  const h = host.toLowerCase();
  return allowed.some((a) => {
    const p = a.toLowerCase().trim();
    if (p.startsWith('*.')) return h === p.slice(2) || h.endsWith(p.slice(1));
    return h === p;
  });
}

function originHost(c: Context<AppEnv>): string | null {
  for (const h of ['origin', 'referer']) {
    const v = c.req.header(h);
    if (!v || v === 'null') continue;
    try {
      return new URL(v).hostname;
    } catch {}
  }
  return null;
}

/**
 * 署名・有効期限・許可ドメインの検査（PLAN-phase2 §D1）。
 * - sig があれば常に検証（不一致は 400 invalid_signature）
 * - 署名必須のキーで sig 無しは 401 signature_required
 * - exp を過ぎていれば 403 expired
 * - 許可ドメインが設定されていて、Referer/Origin がそれ以外なら 403 origin_not_allowed（ヘッダが無ければ通す）
 */
export async function checkSignature(c: Context<AppEnv>): Promise<SignatureResult> {
  const rec = c.get('keyRecord');
  const plan = c.get('plan');
  const sig = c.req.query('sig') ?? c.req.query('amp;sig');
  const { now } = c.get('deps');

  if (rec?.allowedOrigins?.length && hasFeature(plan, 'signedOnly')) {
    const host = originHost(c);
    if (host && !hostAllowed(host, rec.allowedOrigins)) {
      throw new ApiError('origin_not_allowed', `このキーは ${host} からは使えません（許可ドメインの設定を確認してください）。`);
    }
  }

  if (sig === undefined) {
    if (rec?.requireSignature && hasFeature(plan, 'signedOnly')) {
      throw new ApiError('signature_required', 'このキーは署名付き URL（sig）が必須です。', 'sig');
    }
    return { signed: false, exp: null };
  }

  if (!rec || !rec.secret) throw new ApiError('invalid_signature', 'sig を検証するには key が必要です。', 'key');
  if (!hasFeature(plan, 'signedUrls')) throw new ApiError('plan_required', 'このプランでは署名付き URL を使えません。', 'sig');
  const expRaw = c.req.query('exp');
  let exp: number | null = null;
  if (expRaw !== undefined) {
    if (!/^\d{1,12}$/.test(expRaw)) throw new ApiError('invalid_signature', 'exp は UNIX 秒（整数）で指定してください。', 'exp');
    exp = Number(expRaw);
  }
  if (!(await verifySignature(rec.secret, rawQuery(c.req.url), sig))) {
    throw new ApiError('invalid_signature', '署名（sig）が一致しません。パラメータを変えた場合は署名し直してください。', 'sig');
  }
  if (exp !== null && exp * 1000 <= now()) throw new ApiError('expired', 'この URL の有効期限（exp）が切れています。', 'exp');
  return { signed: true, exp };
}
