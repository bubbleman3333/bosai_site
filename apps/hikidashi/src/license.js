'use strict';
// Gumroad のライセンスキーを確認する（main プロセスで使う）。
// https://gumroad.com/help/article/76-license-keys の /v2/licenses/verify を呼ぶ。
const { evaluateLicenseResponse } = require('./core');

/**
 * 戻り値:
 *  { network: false, error }            … 通信できなかった（オフラインなど）
 *  { network: true, valid: true, email } … 有効
 *  { network: true, valid: false, reason } … 無効
 */
async function verifyLicense({ productId, key, increment = false, endpoint, maxUses = 0, fetchImpl = globalThis.fetch, timeoutMs = 10_000 }) {
  const body = new URLSearchParams({ product_id: productId, license_key: key, increment_uses_count: String(!!increment) });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctrl.signal });
  } catch (e) {
    return { network: false, error: '通信できませんでした' };
  } finally {
    clearTimeout(timer);
  }
  if (res.status >= 500) return { network: false, error: `サーバーが応答しません（${res.status}）` };
  let json = null;
  try { json = await res.json(); } catch { return { network: false, error: '応答を読み取れませんでした' }; }
  const r = evaluateLicenseResponse(json, { maxUses: increment ? maxUses : 0 });
  return { network: true, ...r };
}

module.exports = { verifyLicense };
