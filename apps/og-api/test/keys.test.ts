import { describe, expect, it } from 'vitest';
import { listKeys } from '../src/core/keys';
import { signParams } from '../src/core/sign';
import { FREE_KEY, PRO_KEY, makeApp, q } from './helpers';

const json = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const bearer = (key: string, init: RequestInit = {}): RequestInit => ({ ...init, headers: { ...(init.headers as object), Authorization: `Bearer ${key}` } });

describe('API キー発行と使用量', () => {
  it('発行 → 利用 → usage に日別・テンプレ別・キャッシュが反映', async () => {
    const { get } = await makeApp();
    const res = await get('/api/keys', json({ email: 'User@Example.com' }));
    expect(res.status).toBe(201);
    const k = await res.json();
    expect(k.key).toMatch(/^og_live_[A-Za-z0-9]{24}$/);
    expect(k.secret).toMatch(/^og_sec_[A-Za-z0-9]{32}$/);
    expect(k).toMatchObject({ plan: 'free', email: 'u***@example.com', requireSignature: false, canRestrict: false });

    const u0 = await (await get('/api/usage', bearer(k.key))).json();
    expect(u0).toMatchObject({ plan: 'free', used: 0, limit: 1000, cache: { hit: 0, miss: 0 } });
    expect(u0.daily).toHaveLength(30);

    await get(`/api/og?${q({ title: 'a', key: k.key })}`); // MISS
    await get(`/api/og?${q({ title: 'a', key: k.key })}`); // HIT
    await get(`/api/og?${q({ title: 'b', template: 'paper', key: k.key })}`); // MISS
    await get(`/api/og?${q({ title: 'a', key: k.key, accent: 'zz' })}`); // エラー
    const u1 = await (await get(`/api/usage?key=${k.key}`)).json();
    expect(u1.used).toBe(2);
    expect(u1.cache).toEqual({ hit: 1, miss: 2 });
    expect(u1.byTemplate).toEqual({ blog: 1, paper: 1 });
    expect(u1.daily[29]).toMatchObject({ date: '2026-11-15', renders: 2, hits: 1, errors: 1 });
  });

  it('キーは平文で保存しない', async () => {
    const { get, kv } = await makeApp();
    const k = await (await get('/api/keys', json({ email: 'a@b.co' }))).json();
    const all = await kv.list('');
    expect(all.some((x) => x.includes(k.key))).toBe(false);
    for (const x of all) expect(await kv.get(x)).not.toContain(k.key);
    expect((await listKeys(kv)).map((r) => r.id)).toContain(k.id);
  });

  it('同じメールは 1 キー（409 key_exists）、不正メールは 400', async () => {
    const { get } = await makeApp();
    expect((await get('/api/keys', json({ email: 'dup@example.com' }))).status).toBe(201);
    const r = await get('/api/keys', json({ email: 'DUP@example.com' }));
    expect(r.status).toBe(409);
    expect((await r.json()).error.code).toBe('key_exists');
    expect((await get('/api/keys', json({ email: 'nope' }))).status).toBe(400);
  });

  it('発行は IP ごと 5 回/時', async () => {
    const { get } = await makeApp();
    for (let i = 0; i < 5; i++) expect((await get('/api/keys', json({ email: `r${i}@example.com` }, { 'X-Forwarded-For': '7.7.7.7' }))).status).toBe(201);
    expect((await get('/api/keys', json({ email: 'r9@example.com' }, { 'X-Forwarded-For': '7.7.7.7' }))).status).toBe(429);
    expect((await get('/api/keys', json({ email: 'r9@example.com' }, { 'X-Forwarded-For': '8.8.8.8' }))).status).toBe(201);
  });

  it('設定変更: Free は 403、Pro は署名必須・許可ドメインを設定でき、すぐ効く', async () => {
    const { get } = await makeApp();
    const patch = (key: string, body: unknown) => get('/api/keys/me', bearer(key, { ...json(body), method: 'PATCH' }));
    const f = await patch(FREE_KEY, { requireSignature: true });
    expect(f.status).toBe(403);
    expect((await f.json()).error.code).toBe('plan_required');
    expect((await patch(PRO_KEY, { allowedOrigins: ['not a host!'] })).status).toBe(400);
    const p = await patch(PRO_KEY, { requireSignature: true, allowedOrigins: ['Example.com', '*.example.com'] });
    expect(p.status).toBe(200);
    expect(await p.json()).toMatchObject({ requireSignature: true, allowedOrigins: ['example.com', '*.example.com'], canRestrict: true });
    expect((await get(`/api/og?${q({ title: 'x', key: PRO_KEY })}`)).status).toBe(401);
    // キー無し・不正キーでは変更できない
    expect((await get('/api/keys/me', { ...json({}), method: 'PATCH' })).status).toBe(401);
    expect((await patch('og_live_xxxxxxxxxxxxxxxxxxxxxxxx', {})).status).toBe(401);
  });

  it('secret の再発行で旧 secret の署名は無効', async () => {
    const { get } = await makeApp();
    const k = await (await get('/api/keys', json({ email: 'rot@example.com' }))).json();
    const oldUrl = `/api/og?${await signParams(k.secret, { key: k.key, title: 'rot' })}`;
    expect((await get(oldUrl)).status).toBe(200);
    const r = await (await get('/api/keys/me/rotate-secret', bearer(k.key, { method: 'POST' }))).json();
    expect(r.secret).not.toBe(k.secret);
    expect((await get(`/api/og?${await signParams(k.secret, { key: k.key, title: 'rot2' })}`)).status).toBe(400);
    expect((await get(`/api/og?${await signParams(r.secret, { key: k.key, title: 'rot2' })}`)).status).toBe(200);
  });
});

describe('管理 CLI（scripts/keys.mjs）', () => {
  it('create → list → set-plan → disable で API からも反映', async () => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'kumihan-cli-'));
    const env = { ...process.env, KEYS_DB: join(dir, 'k.sqlite'), NODE_OPTIONS: '--disable-warning=ExperimentalWarning' };
    const run = (...a: string[]) => execFileSync('npx', ['tsx', 'scripts/keys.mjs', ...a], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      const out = JSON.parse(run('create', '--plan', 'pro', '--email', 'cli@example.com'));
      expect(out).toMatchObject({ plan: 'pro' });
      expect(run('list')).toContain(out.id);
      run('set-plan', out.id, 'hobby');
      run('disable', out.id);
      const { SqliteKV } = await import('../src/node/sqlite-kv');
      const { findByKey } = await import('../src/core/keys');
      const kv = new SqliteKV(env.KEYS_DB);
      expect(await findByKey(kv, out.key)).toMatchObject({ plan: 'hobby', active: false });
      kv.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
