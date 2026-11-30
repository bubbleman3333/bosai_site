// Kumihan OG の署名付き URL を作る（Node 18 以上、依存なし）
// 使い方: node examples/sign.mjs <secret> 'key=og_live_...&title=...&exp=...'
import { createHmac } from 'node:crypto';

/** 署名用の正規形: sig 以外の全パラメータを名前順に encodeURIComponent(名前)=encodeURIComponent(値) で & 連結 */
export function canonical(params) {
  return Object.keys(params)
    .filter((k) => k !== 'sig')
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
    .join('&');
}

export function sign(secret, params) {
  const c = canonical(params);
  const sig = createHmac('sha256', secret).update(c).digest('base64url').slice(0, 32);
  return `${c}&sig=${sig}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [secret, query] = process.argv.slice(2);
  if (!secret || !query) {
    console.error("usage: node examples/sign.mjs <secret> 'key=...&title=...'");
    process.exit(1);
  }
  console.log(sign(secret, Object.fromEntries(new URLSearchParams(query))));
}
