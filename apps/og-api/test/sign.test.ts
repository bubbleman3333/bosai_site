import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { canonicalFromParams, canonicalQuery, safeEqual, signCanonical, signParams } from '../src/core/sign';
// @ts-expect-error JS の例（型定義なし）
import { sign as nodeSign } from '../examples/sign.mjs';
import { FREE_KEY, HOBBY_KEY, PRO_KEY, makeApp, q } from './helpers';

const FREE_SECRET = 'og_sec_freedemo000000000000000000000000';
const PRO_SECRET = 'og_sec_prodemo0000000000000000000000000';

/** docs に載せるテストベクタ */
export const VECTOR = {
  secret: 'og_sec_0123456789abcdefABCDEF0123456789',
  params: { key: 'og_live_example000000000000', title: '月収10万円を目指す！ (2026年版)', template: 'blog', exp: '1893456000' },
  canonical:
    'exp=1893456000&key=og_live_example000000000000&template=blog&title=%E6%9C%88%E5%8F%8E10%E4%B8%87%E5%86%86%E3%82%92%E7%9B%AE%E6%8C%87%E3%81%99%EF%BC%81%20(2026%E5%B9%B4%E7%89%88)',
};

function phpAvailable() {
  try {
    execFileSync('php', ['-v'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe('署名: 正規形と HMAC', () => {
  it('正規形: 名前順・sig を除く・同名は最初・&amp; を直す', () => {
    expect(canonicalQuery('title=b&key=a&sig=zzz&title=c')).toBe('key=a&title=b');
    expect(canonicalQuery('title=a%20b&amp;key=k')).toBe('key=k&title=a%20b');
    expect(canonicalQuery('title=a+b')).toBe('title=a%20b');
    expect(canonicalFromParams(VECTOR.params)).toBe(VECTOR.canonical);
  });

  it('テストベクタ: TS 実装・examples/sign.mjs・examples/sign.php が一致', async () => {
    const sig = await signCanonical(VECTOR.secret, VECTOR.canonical);
    expect(sig).toHaveLength(32);
    expect(nodeSign(VECTOR.secret, VECTOR.params)).toBe(`${VECTOR.canonical}&sig=${sig}`);
    if (phpAvailable()) {
      const query = new URLSearchParams(VECTOR.params).toString();
      const out = execFileSync('php', [new URL('../examples/sign.php', import.meta.url).pathname, VECTOR.secret, query]).toString().trim();
      expect(out).toBe(`${VECTOR.canonical}&sig=${sig}`);
    }
    // docs に載せている値と一致すること
    expect(sig).toMatchSnapshot();
  });

  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
  });
});

describe('署名: API', () => {
  const signed = async (secret: string, params: Record<string, string>) => `/api/og?${await signParams(secret, params)}`;

  it('正しい署名で 200、1 文字改変で 400、パラメータ順を変えても OK', async () => {
    const { get } = await makeApp();
    const url = await signed(FREE_SECRET, { key: FREE_KEY, title: '署名テスト' });
    expect((await get(url)).status).toBe(200);
    const tampered = url.replace(encodeURIComponent('署名テスト'), encodeURIComponent('署名テスタ'));
    const r = await get(tampered);
    expect(r.status).toBe(400);
    expect((await r.json()).error.code).toBe('invalid_signature');
    const qs = new URLSearchParams(url.split('?')[1]);
    const reordered = [...qs.entries()].reverse().map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    expect((await get(`/api/og?${reordered}`)).status).toBe(200);
  });

  it('exp の境界: 未来は 200（max-age は残り秒以下）、過去は 403 expired、形式不正は 400', async () => {
    const t = { v: Date.UTC(2026, 10, 15, 12, 0, 0) };
    const { get } = await makeApp({ now: () => t.v });
    const nowSec = t.v / 1000;
    const ok = await get(await signed(FREE_SECRET, { key: FREE_KEY, title: 'exp', exp: String(nowSec + 120) }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe('public, max-age=120, s-maxage=120');
    const edge = await get(await signed(FREE_SECRET, { key: FREE_KEY, title: 'exp2', exp: String(nowSec) }));
    expect((await edge.json()).error.code).toBe('expired');
    const bad = await get(await signed(FREE_SECRET, { key: FREE_KEY, title: 'exp3', exp: 'tomorrow' }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.param).toBe('exp');
  });

  it('署名必須のキー: sig 無しは 401、署名付きは 200', async () => {
    const { get, kv } = await makeApp();
    const raw = JSON.parse((await kv.get(`key:${PRO_KEY}`))!);
    await kv.put(`key:${PRO_KEY}`, JSON.stringify({ ...raw, requireSignature: true }));
    const r = await get(`/api/og?${q({ key: PRO_KEY, title: 'must' })}`);
    expect(r.status).toBe(401);
    expect((await r.json()).error.code).toBe('signature_required');
    expect((await get(await signed(PRO_SECRET, { key: PRO_KEY, title: 'must' }))).status).toBe(200);
  });

  it('許可ドメイン: 一致は 200、不一致は 403、Referer 無しは通す、ワイルドカード', async () => {
    const { get, kv } = await makeApp();
    const raw = JSON.parse((await kv.get(`key:${PRO_KEY}`))!);
    await kv.put(`key:${PRO_KEY}`, JSON.stringify({ ...raw, allowedOrigins: ['example.com', '*.blog.example'] }));
    const url = `/api/og?${q({ key: PRO_KEY, title: 'origin' })}`;
    expect((await get(url, { headers: { Referer: 'https://example.com/post/1' } })).status).toBe(200);
    expect((await get(url, { headers: { Referer: 'https://a.blog.example/x' } })).status).toBe(200);
    const ng = await get(url, { headers: { Referer: 'https://evil.example/' } });
    expect(ng.status).toBe(403);
    expect((await ng.json()).error.code).toBe('origin_not_allowed');
    expect((await get(url)).status).toBe(200);
  });

  it('許可ドメイン・署名必須は Pro 以上でのみ効く（Hobby に設定されていても無視）', async () => {
    const { get, kv } = await makeApp();
    const raw = JSON.parse((await kv.get(`key:${HOBBY_KEY}`))!);
    await kv.put(`key:${HOBBY_KEY}`, JSON.stringify({ ...raw, requireSignature: true, allowedOrigins: ['example.com'] }));
    expect((await get(`/api/og?${q({ key: HOBBY_KEY, title: 'h' })}`, { headers: { Referer: 'https://other.test/' } })).status).toBe(200);
  });

  it('署名済みは分間レートが 2 倍', async () => {
    const { get } = await makeApp({ plans: { free: { perMinute: 1 } } });
    expect((await get(`/api/og?${q({ key: FREE_KEY, title: 'u1' })}`)).status).toBe(200);
    expect((await get(`/api/og?${q({ key: FREE_KEY, title: 'u2' })}`)).status).toBe(429);
    const { get: get2 } = await makeApp({ plans: { free: { perMinute: 1 } } });
    expect((await get2(await signed(FREE_SECRET, { key: FREE_KEY, title: 's1' }))).status).toBe(200);
    expect((await get2(await signed(FREE_SECRET, { key: FREE_KEY, title: 's2' }))).status).toBe(200);
    expect((await get2(await signed(FREE_SECRET, { key: FREE_KEY, title: 's3' }))).status).toBe(429);
  });

  it('key 無しで sig は 400', async () => {
    const { get } = await makeApp();
    const r = await get('/api/og?title=a&sig=abcdefabcdefabcdefabcdefabcdefab');
    expect((await r.json()).error.code).toBe('invalid_signature');
  });
});
