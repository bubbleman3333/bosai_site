/**
 * 署名付き URL（HMAC-SHA256）。Web Crypto だけを使い Node 非依存。
 *
 * 署名対象（正規形）: クエリから `sig` を除いた全パラメータ（key・exp を含む）を
 * デコードした値のまま、名前順（同名は最初の 1 つ）に `encodeURIComponent(名前)=encodeURIComponent(値)` を `&` で連結した文字列。
 * sig = HMAC-SHA256(secret, 正規形) を base64url にした先頭 32 文字。
 */

export const SIG_LENGTH = 32;

/** 生のクエリ文字列（? の後ろ）を、署名用の正規形にする */
export function canonicalQuery(rawQuery: string): string {
  const seen = new Map<string, string>();
  for (const part of rawQuery.replace(/^\?/, '').split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const dec = (s: string) => decodeURIComponent(s.replace(/\+/g, ' '));
    let name = dec(eq < 0 ? part : part.slice(0, eq));
    const value = eq < 0 ? '' : dec(part.slice(eq + 1));
    name = name.replace(/^(amp;)+/, ''); // &amp; のままコピーされた URL
    if (name === 'sig' || seen.has(name)) continue;
    seen.set(name, value);
  }
  return [...seen.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

/** オブジェクトから正規形を作る（署名ヘルパ・テスト用） */
export function canonicalFromParams(params: Record<string, string | number>): string {
  return canonicalQuery(
    Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&'),
  );
}

function base64url(buf: ArrayBuffer): string {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const keyCache = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string): Promise<CryptoKey> {
  let k = keyCache.get(secret);
  if (!k) {
    k = crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    if (keyCache.size > 1000) keyCache.clear();
    keyCache.set(secret, k);
  }
  return k;
}

export async function signCanonical(secret: string, canonical: string): Promise<string> {
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), new TextEncoder().encode(canonical));
  return base64url(mac).slice(0, SIG_LENGTH);
}

/** 定数時間比較 */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function verifySignature(secret: string, rawQuery: string, sig: string): Promise<boolean> {
  return safeEqual(await signCanonical(secret, canonicalQuery(rawQuery)), sig);
}

/** params に sig を付けたクエリ文字列を返す */
export async function signParams(secret: string, params: Record<string, string | number>): Promise<string> {
  const canonical = canonicalFromParams(params);
  return `${canonical}&sig=${await signCanonical(secret, canonical)}`;
}

/** secret の形式: og_sec_ + 32 桁英数字 */
export const SECRET_RE = /^og_sec_[A-Za-z0-9]{32}$/;

export function randomToken(len: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const out: string[] = [];
  const buf = new Uint8Array(len * 2);
  while (out.length < len) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < 248 && out.length < len) out.push(chars[b % 62]);
    }
  }
  return out.join('');
}
