import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/core/templates';
import { TITLES } from './fixtures/titles';
import { FREE_KEY, HOBBY_KEY, PRO_KEY, makeApp, pngInfo, q } from './helpers';

describe('/api/og', () => {
  it('200 / image/png / PNG シグネチャ / サイズどおり', async () => {
    const { get } = await makeApp();
    const cases: Array<[Record<string, string>, number, number]> = [
      [{}, 1200, 630],
      [{ size: 'og' }, 1200, 630],
      [{ size: 'twitter' }, 1200, 600],
      [{ size: 'square' }, 1200, 1200],
      [{ scale: '2', key: HOBBY_KEY }, 2400, 1260],
    ];
    for (const [extra, w, h] of cases) {
      const res = await get(`/api/og?${q({ title: 'こんにちは', ...extra })}`);
      expect(res.status, JSON.stringify(extra)).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/png');
      const info = pngInfo(await res.arrayBuffer());
      expect(info).toEqual({ ok: true, width: w, height: h });
    }
  });

  it('全テンプレ × {短文, 長文, 任意項目すべて, 任意項目なし} が 200', async () => {
    const { get } = await makeApp();
    const variants: Record<string, Record<string, string>> = {
      short: { title: TITLES.short },
      long: { title: TITLES.t200 },
      all: { title: TITLES.next, subtitle: TITLES.weather, site: 'kumihan.dev', author: '山田 太郎', date: '2026-11-30', tag: 'Next.js,組版,テスト', theme: 'light', accent: 'c8372d', bg: 'fafafa', font: 'serif', align: 'center' },
      none: { title: TITLES.money },
    };
    for (const t of TEMPLATES) {
      for (const [name, v] of Object.entries(variants)) {
        const res = await get(`/api/og?${q({ template: t.id, ...v })}`);
        expect(res.status, `${t.id}/${name}`).toBe(200);
        expect(pngInfo(await res.arrayBuffer()).ok).toBe(true);
      }
    }
  });

  it('10 文字と 120 文字で X-OG-Font-Size が異なる', async () => {
    const { get } = await makeApp();
    const a = await get(`/api/og?${q({ title: '十文字のタイトルです' })}`);
    const b = await get(`/api/og?${q({ title: TITLES.t120 })}`);
    expect(Number(a.headers.get('x-og-font-size'))).toBeGreaterThan(Number(b.headers.get('x-og-font-size')));
  });

  it('1 回目 MISS・2 回目 HIT、HIT では使用量が増えない。If-None-Match で 304', async () => {
    const { get } = await makeApp();
    const url = `/api/og?${q({ title: 'キャッシュ', key: FREE_KEY })}`;
    const r1 = await get(url);
    expect(r1.headers.get('x-og-cache')).toBe('MISS');
    expect(r1.headers.get('x-ratelimit-remaining')).toBe('999');
    const r2 = await get(url);
    expect(r2.headers.get('x-og-cache')).toBe('HIT');
    expect(r2.headers.get('x-ratelimit-remaining')).toBe('999');
    const etag = r1.headers.get('etag')!;
    expect(etag).toMatch(/^"[0-9a-f]{16}"$/);
    expect(r1.headers.get('cache-control')).toContain('max-age=3600'); // free は透かしあり → デモと同じ短いキャッシュ
    const r3 = await get(url, { headers: { 'If-None-Match': etag } });
    expect(r3.status).toBe(304);
    expect(await r3.text()).toBe('');
    expect(r3.headers.get('x-ratelimit-remaining')).toBe('999');
  });

  it('有料キーは長いキャッシュ、キー無しはデモ（透かし・短いキャッシュ・日次上限ヘッダ）', async () => {
    const { get } = await makeApp();
    const paid = await get(`/api/og?${q({ title: 'a', key: PRO_KEY })}`);
    expect(paid.headers.get('cache-control')).toBe('public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800');
    expect(paid.headers.get('x-ratelimit-limit')).toBe('100000');
    const demo = await get(`/api/og?${q({ title: 'a' })}`);
    expect(demo.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(demo.headers.get('x-ratelimit-limit')).toBe('100');
    // 透かしの有無で別画像（ETag が違う）
    expect(demo.headers.get('etag')).not.toBe(paid.headers.get('etag'));
  });

  it('Bearer でもキーを渡せる', async () => {
    const { get } = await makeApp();
    const res = await get(`/api/og?${q({ title: 'a' })}`, { headers: { Authorization: `Bearer ${HOBBY_KEY}` } });
    expect(res.headers.get('x-ratelimit-limit')).toBe('10000');
  });

  it('free キーで scale=2 → 403、存在しないキー → 401', async () => {
    const { get } = await makeApp();
    const r1 = await get(`/api/og?${q({ title: 'a', scale: '2', key: FREE_KEY })}`);
    expect(r1.status).toBe(403);
    expect((await r1.json()).error.code).toBe('plan_required');
    const r2 = await get(`/api/og?${q({ title: 'a', key: 'og_live_nope00000000000000000' })}`);
    expect(r2.status).toBe(401);
    expect((await r2.json()).error.code).toBe('invalid_key');
  });

  it('エラーは §3.4 の形式', async () => {
    const { get } = await makeApp();
    const res = await get('/api/og');
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: { code: 'title_required', message: 'title は必須です。', param: 'title', docs: '/docs#errors' } });
    const r2 = await get(`/api/og?${q({ title: 'a', template: 'nope' })}`);
    expect((await r2.json()).error.code).toBe('unknown_template');
  });

  it('HEAD は 200・本文なし、POST は 405、未定義パスは 404 JSON', async () => {
    const { get } = await makeApp();
    const head = await get(`/api/og?${q({ title: 'head' })}`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-type')).toBe('image/png');
    expect((await head.arrayBuffer()).byteLength).toBe(0);
    const post = await get('/api/og', { method: 'POST' });
    expect(post.status).toBe(405);
    expect((await post.json()).error.code).toBe('method_not_allowed');
    const nf = await get('/api/nope');
    expect(nf.status).toBe(404);
    expect((await nf.json()).error.code).toBe('not_found');
  });

  it('debug=1 は組版 JSON を返し、使用量は増えない', async () => {
    const { get } = await makeApp();
    const res = await get(`/api/og?${q({ title: TITLES.weather, debug: '1', key: FREE_KEY })}`);
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.title.lines.join('')).toBe(TITLES.weather);
    expect(typeof j.title.fontSize).toBe('number');
    const u = await (await get(`/api/usage?key=${FREE_KEY}`)).json();
    expect(u.used).toBe(0);
  });

  it('_naive=1 はデモのみ有効（比較用）', async () => {
    const { get } = await makeApp();
    const naive = await (await get(`/api/og?${q({ title: TITLES.t120, _naive: '1', debug: '1' })}`)).json();
    const nice = await (await get(`/api/og?${q({ title: TITLES.t120, debug: '1' })}`)).json();
    expect(naive.title.fontSize).toBe(76);
    expect(naive.title.lines.length).toBeGreaterThan(nice.title.lines.length);
    const keyed = await (await get(`/api/og?${q({ title: TITLES.t120, _naive: '1', debug: '1', key: PRO_KEY })}`)).json();
    expect(keyed.title).toEqual(nice.title);
  });
});

describe('メタ・LP・事前登録', () => {
  it('/api/templates が 7 件以上・パラメータ仕様つき', async () => {
    const { get } = await makeApp();
    const j = await (await get('/api/templates')).json();
    expect(j.templates.length).toBeGreaterThanOrEqual(7);
    expect(j.params.some((p: { name: string }) => p.name === 'title')).toBe(true);
  });

  it('/api/usage が正しい used を返す', async () => {
    const { get } = await makeApp();
    await get(`/api/og?${q({ title: '1', key: FREE_KEY })}`);
    await get(`/api/og?${q({ title: '2', key: FREE_KEY })}`);
    await get(`/api/og?${q({ title: '2', key: FREE_KEY })}`); // HIT
    const u = await (await get(`/api/usage?key=${FREE_KEY}`)).json();
    expect(u).toMatchObject({ plan: 'free', limit: 1000, used: 2, remaining: 998 });
    expect(u.resetAt).toBe('2026-12-01T00:00:00.000Z');
    expect((await get('/api/usage')).status).toBe(401);
  });

  it('/api/waitlist: 正常 200、不正メール 400、不正 plan 400', async () => {
    const { get, kv } = await makeApp();
    const post = (body: unknown) => get('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const ok = await post({ email: 'Test@Example.com', plan: 'pro' });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true });
    expect(await kv.get('waitlist:test@example.com')).toContain('"plan":"pro"');
    expect((await post({ email: 'Test@Example.com', plan: 'hobby' })).status).toBe(200); // 重複は上書き
    expect((await post({ email: 'not-an-email', plan: 'pro' })).status).toBe(400);
    expect((await post({ email: 'a@b.co', plan: 'gold' })).status).toBe(400);
  });

  it('GET / と /docs が text/html、/healthz', async () => {
    const { get } = await makeApp();
    for (const p of ['/', '/docs']) {
      const res = await get(p);
      expect(res.status, p).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
    }
    expect(await (await get('/healthz')).json()).toEqual({ ok: true });
    expect((await get('/assets/../../package.json')).status).toBe(404);
  });
});
