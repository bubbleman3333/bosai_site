import { describe, expect, it } from 'vitest';
import { ERROR_STATUS, type ErrorCode } from '../src/core/errors';
import { signParams } from '../src/core/sign';
import { FREE_KEY, PRO_KEY, makeApp, patchKey, q } from './helpers';

const FREE_SECRET = 'og_sec_freedemo000000000000000000000000';

type Case = {
  name: string;
  code: ErrorCode;
  param?: string;
  url: string;
  init?: RequestInit;
  app?: Parameters<typeof makeApp>[0];
  /** KV を事前に書き換える */
  setup?: (kv: import('../src/core/store/kv').KVStore) => Promise<void>;
  /** 事前に送るリクエスト（上限を使い切るなど） */
  before?: string[];
  headers?: Record<string, RegExp>;
};

const PRO_LOCKED = async (kv: import('../src/core/store/kv').KVStore) => {
  await patchKey(kv, PRO_KEY, { requireSignature: true, allowedOrigins: ['example.com'] });
};

const CASES: Case[] = [
  { name: 'title 無し', code: 'title_required', param: 'title', url: '/api/og' },
  { name: 'title が空白のみ', code: 'title_required', param: 'title', url: `/api/og?${q({ title: '　 ' })}` },
  { name: 'title が絵文字のみ', code: 'title_required', param: 'title', url: `/api/og?${q({ title: '🎉' })}` },
  { name: 'title 201 文字', code: 'param_too_long', param: 'title', url: `/api/og?${q({ title: 'あ'.repeat(201) })}` },
  { name: 'subtitle 121 文字', code: 'param_too_long', param: 'subtitle', url: `/api/og?${q({ title: 'a', subtitle: 'あ'.repeat(121) })}` },
  { name: 'site 41 文字', code: 'param_too_long', param: 'site', url: `/api/og?${q({ title: 'a', site: 'x'.repeat(41) })}` },
  { name: 'tag 21 文字', code: 'param_too_long', param: 'tag', url: `/api/og?${q({ title: 'a', tag: 'x'.repeat(21) })}` },
  { name: 'accent 形式不正', code: 'invalid_param', param: 'accent', url: `/api/og?${q({ title: 'a', accent: 'zzz' })}` },
  { name: 'bg 形式不正', code: 'invalid_param', param: 'bg', url: `/api/og?${q({ title: 'a', bg: '12345' })}` },
  { name: 'size 不正', code: 'invalid_param', param: 'size', url: `/api/og?${q({ title: 'a', size: 'huge' })}` },
  { name: 'theme 不正', code: 'invalid_param', param: 'theme', url: `/api/og?${q({ title: 'a', theme: 'blue' })}` },
  { name: 'font 不正', code: 'invalid_param', param: 'font', url: `/api/og?${q({ title: 'a', font: 'comic' })}` },
  { name: 'align 不正', code: 'invalid_param', param: 'align', url: `/api/og?${q({ title: 'a', align: 'right' })}` },
  { name: 'scale 不正', code: 'invalid_param', param: 'scale', url: `/api/og?${q({ title: 'a', scale: '3' })}` },
  { name: 'tag 4 個', code: 'invalid_param', param: 'tag', url: `/api/og?${q({ title: 'a', tag: 'a,b,c,d' })}` },
  { name: '改行 4 つ', code: 'invalid_param', param: 'title', url: `/api/og?${q({ title: '1\n2\n3\n4\n5' })}` },
  { name: '不正な % エンコード（途中で切れた UTF-8）', code: 'invalid_param', param: 'title', url: '/api/og?title=%E3%81' },
  { name: '不正な % エンコード（16 進でない）', code: 'invalid_param', param: 'title', url: '/api/og?title=%ZZabc' },
  { name: '未知のテンプレ', code: 'unknown_template', param: 'template', url: `/api/og?${q({ title: 'a', template: 'nope' })}` },
  { name: '存在しないキー', code: 'invalid_key', param: 'key', url: `/api/og?${q({ title: 'a', key: 'og_live_nope00000000000000000' })}` },
  { name: '存在しない Bearer', code: 'invalid_key', param: 'key', url: `/api/og?${q({ title: 'a' })}`, init: { headers: { Authorization: 'Bearer og_live_x' } } },
  { name: 'sig 不一致', code: 'invalid_signature', param: 'sig', url: `/api/og?${q({ title: 'a', key: FREE_KEY, sig: 'x'.repeat(32) })}` },
  { name: 'exp 形式不正', code: 'invalid_signature', param: 'exp', url: `/api/og?${q({ title: 'a', key: FREE_KEY, exp: 'x', sig: 'x'.repeat(32) })}` },
  { name: '/api/usage にキー無し', code: 'invalid_key', param: 'key', url: '/api/usage' },
  { name: 'free で scale=2', code: 'plan_required', param: 'scale', url: `/api/og?${q({ title: 'a', scale: '2', key: FREE_KEY })}` },
  { name: '署名必須キーで sig 無し', code: 'signature_required', param: 'sig', url: `/api/og?${q({ title: 'a', key: PRO_KEY })}`, setup: PRO_LOCKED },
  {
    name: '期限切れ',
    code: 'expired',
    param: 'exp',
    url: '',
    setup: async () => {},
  },
  {
    name: '許可ドメイン外',
    code: 'origin_not_allowed',
    url: `/api/og?${q({ title: 'a', key: PRO_KEY })}`,
    setup: async (kv) => {
      await patchKey(kv, PRO_KEY, { allowedOrigins: ['example.com'] });
    },
    init: { headers: { Referer: 'https://evil.test/' } },
  },
  { name: '未定義パス', code: 'not_found', url: '/api/nope' },
  { name: '未定義パス（ルート外）', code: 'not_found', url: '/nope.html' },
  { name: 'POST /api/og', code: 'method_not_allowed', url: '/api/og', init: { method: 'POST' } },
  { name: 'PUT /api/og', code: 'method_not_allowed', url: '/api/og?title=a', init: { method: 'PUT' } },
  { name: 'DELETE /api/og', code: 'method_not_allowed', url: '/api/og?title=a', init: { method: 'DELETE' } },
  {
    name: '同じメールでキー発行',
    code: 'key_exists',
    param: 'email',
    url: '/api/keys',
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'dup@example.com' }) },
    before: [],
    setup: async (kv) => {
      const { createKey } = await import('../src/core/keys');
      await createKey(kv, { plan: 'free', email: 'dup@example.com', now: 0 });
    },
  },
  { name: 'GET /api/waitlist', code: 'method_not_allowed', url: '/api/waitlist' },
  { name: '8KB 超のクエリ', code: 'uri_too_long', url: `/api/og?title=a&pad=${'x'.repeat(9000)}` },
  {
    name: '分間レート超過',
    code: 'rate_limited',
    url: `/api/og?${q({ title: 'r3', key: FREE_KEY })}`,
    app: { plans: { free: { perMinute: 2 } } },
    before: [`/api/og?${q({ title: 'r1', key: FREE_KEY })}`, `/api/og?${q({ title: 'r2', key: FREE_KEY })}`],
    headers: { 'retry-after': /^\d+$/ },
  },
  {
    name: '月間上限超過',
    code: 'quota_exceeded',
    url: `/api/og?${q({ title: 'q2', key: FREE_KEY })}`,
    app: { plans: { free: { monthly: 1, perMinute: 100 } } },
    before: [`/api/og?${q({ title: 'q1', key: FREE_KEY })}`],
    headers: { 'x-ratelimit-reset': /^\d+$/, 'x-ratelimit-remaining': /^0$/ },
  },
  {
    name: '描画失敗',
    code: 'render_failed',
    url: `/api/og?${q({ title: 'boom' })}`,
    app: {
      rasterizer: {
        toPng() {
          throw new Error('boom');
        },
      },
    },
  },
];

describe('エラー系（表駆動）', () => {
  for (const c of CASES) {
    it(`${c.code}: ${c.name}`, async () => {
      const { get, kv } = await makeApp(c.app);
      await c.setup?.(kv);
      for (const b of c.before ?? []) expect((await get(b)).status).toBe(200);
      const url = c.code === 'expired' ? `/api/og?${await signParams(FREE_SECRET, { key: FREE_KEY, title: 'a', exp: '1000' })}` : c.url;
      const res = await get(url, c.init);
      expect(res.status).toBe(ERROR_STATUS[c.code]);
      expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8');
      expect(res.headers.get('cache-control')).toBe('no-store');
      const j = await res.json();
      expect(j.error.code).toBe(c.code);
      expect(typeof j.error.message).toBe('string');
      expect(j.error.docs).toBe('/docs#errors');
      if (c.param) expect(j.error.param).toBe(c.param);
      // 内部情報（スタック）を返さない
      expect(JSON.stringify(j)).not.toMatch(/at .*\.ts|boom/);
      for (const [h, re] of Object.entries(c.headers ?? {})) expect(res.headers.get(h), h).toMatch(re);
    });
  }

  it('すべての既存エラーコードに最低 1 ケースある', () => {
    const covered = new Set(CASES.map((c) => c.code));
    for (const code of Object.keys(ERROR_STATUS)) expect(covered.has(code as ErrorCode), code).toBe(true);
  });
});

describe('その他の HTTP の細部', () => {
  it('同名パラメータは最初を採用', async () => {
    const { get } = await makeApp();
    const j = await (await get('/api/og?title=first&title=second&debug=1')).json();
    expect(j.title.lines).toEqual(['first']);
  });

  it('HEAD は本文なしでヘッダは GET と同じ', async () => {
    const { get } = await makeApp();
    const url = `/api/og?${q({ title: 'head' })}`;
    const h = await get(url, { method: 'HEAD' });
    const g = await get(url);
    expect(h.status).toBe(200);
    expect((await h.arrayBuffer()).byteLength).toBe(0);
    expect(h.headers.get('etag')).toBe(g.headers.get('etag'));
  });

  it('If-None-Match の複数値・弱い ETag・* 以外の不一致', async () => {
    const { get } = await makeApp();
    const url = `/api/og?${q({ title: 'etag' })}`;
    const etag = (await get(url)).headers.get('etag')!;
    expect((await get(url, { headers: { 'If-None-Match': `"zzz", ${etag}` } })).status).toBe(304);
    expect((await get(url, { headers: { 'If-None-Match': `W/${etag}` } })).status).toBe(304);
    expect((await get(url, { headers: { 'If-None-Match': '"0000000000000000"' } })).status).toBe(200);
  });

  it('エラー応答はキャッシュされず、正常応答と混ざらない', async () => {
    const { get } = await makeApp();
    expect((await get('/api/og?title=%ZZ')).status).toBe(400);
    expect((await get('/api/og?title=ok')).status).toBe(200);
  });
});
