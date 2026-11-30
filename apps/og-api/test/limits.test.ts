import { describe, expect, it } from 'vitest';
import { FREE_KEY, makeApp, q } from './helpers';

describe('カウント・レート制限', () => {
  it('月間上限 3 → 4 枚目（別 title）が 429 quota_exceeded、翌月に復活', async () => {
    const t = { v: Date.UTC(2026, 10, 30, 23, 0, 0) };
    const { get } = await makeApp({ now: () => t.v, plans: { free: { monthly: 3, perMinute: 1000 } } });
    for (let i = 1; i <= 3; i++) {
      const r = await get(`/api/og?${q({ title: `t${i}`, key: FREE_KEY })}`);
      expect(r.status).toBe(200);
      expect(r.headers.get('x-ratelimit-remaining')).toBe(String(3 - i));
    }
    // キャッシュ済みの URL は上限到達後も HIT で返る
    expect((await get(`/api/og?${q({ title: 't1', key: FREE_KEY })}`)).headers.get('x-og-cache')).toBe('HIT');
    const r4 = await get(`/api/og?${q({ title: 't4', key: FREE_KEY })}`);
    expect(r4.status).toBe(429);
    expect((await r4.json()).error.code).toBe('quota_exceeded');
    expect(r4.headers.get('x-ratelimit-reset')).toBe(String(Date.UTC(2026, 11, 1) / 1000));
    t.v = Date.UTC(2026, 11, 1, 0, 0, 5);
    const r5 = await get(`/api/og?${q({ title: 't4', key: FREE_KEY })}`);
    expect(r5.status).toBe(200);
    expect(r5.headers.get('x-ratelimit-remaining')).toBe('2');
  });

  it('分間レート 2 → 3 回目が 429 rate_limited と Retry-After、次の分で復活', async () => {
    const t = { v: Date.UTC(2026, 10, 15, 12, 0, 10) };
    const { get } = await makeApp({ now: () => t.v, plans: { free: { perMinute: 2 } } });
    const url = (n: number) => `/api/og?${q({ title: `rate${n}`, key: FREE_KEY })}`;
    expect((await get(url(1))).status).toBe(200);
    expect((await get(url(2))).status).toBe(200);
    // キャッシュヒットはレート対象外
    expect((await get(url(1))).status).toBe(200);
    const r3 = await get(url(3));
    expect(r3.status).toBe(429);
    expect((await r3.json()).error.code).toBe('rate_limited');
    expect(r3.headers.get('retry-after')).toBe('50');
    t.v += 60_000;
    expect((await get(url(3))).status).toBe(200);
  });

  it('デモは IP ごとの日次上限', async () => {
    const { get } = await makeApp({ plans: { demo: { daily: 2, perMinute: 1000 } } });
    const ip = (n: string) => ({ headers: { 'X-Forwarded-For': n } });
    expect((await get(`/api/og?${q({ title: 'a' })}`, ip('1.1.1.1'))).status).toBe(200);
    expect((await get(`/api/og?${q({ title: 'b' })}`, ip('1.1.1.1'))).status).toBe(200);
    expect((await get(`/api/og?${q({ title: 'c' })}`, ip('1.1.1.1'))).status).toBe(429);
    expect((await get(`/api/og?${q({ title: 'c' })}`, ip('2.2.2.2'))).status).toBe(200);
  });

  it('事前登録は IP ごと 5 回/分', async () => {
    const { get } = await makeApp();
    const post = () =>
      get('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '9.9.9.9' }, body: JSON.stringify({ email: 'a@b.co', plan: 'pro' }) });
    for (let i = 0; i < 5; i++) expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(429);
  });
});
