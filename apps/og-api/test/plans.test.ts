import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PLANS, FEATURES } from '../src/core/store/plans';
import { FREE_KEY, HOBBY_KEY, PRO_KEY, makeApp, q } from './helpers';

const num = (s: string) => Number(s.replace(/[¥,\s]/g, ''));

describe('プラン（唯一の情報源）', () => {
  it('/api/plans が plans.ts と一致', async () => {
    const { get } = await makeApp({ plans: {} });
    const j = await (await get('/api/plans')).json();
    expect(j.plans.map((p: { id: string }) => p.id)).toEqual(['demo', 'free', 'hobby', 'pro', 'business']);
    // makeApp は分間レートを上書きするので、金額・枚数・機能で比較
    for (const p of j.plans) {
      const d = DEFAULT_PLANS[p.id as keyof typeof DEFAULT_PLANS];
      expect(p.priceJpy).toBe(d.priceJpy);
      expect(p.monthly).toBe(d.monthly);
      expect(p.daily).toBe(d.daily);
      expect(p.features).toEqual(d.features);
    }
    expect(Object.keys(j.features)).toEqual(Object.keys(FEATURES));
  });

  it('README のプラン表が plans.ts と一致', () => {
    const md = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const block = md.split('<!-- plans-table:start -->')[1].split('<!-- plans-table:end -->')[0];
    const rows = block
      .trim()
      .split('\n')
      .slice(2)
      .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
    const byName: Record<string, string[]> = Object.fromEntries(rows.map((r) => [r[0], r]));
    const nameOf = { demo: 'デモ', free: 'Free', hobby: 'Hobby', pro: 'Pro', business: 'Business' } as const;
    for (const p of Object.values(DEFAULT_PLANS)) {
      const r = byName[nameOf[p.id]];
      expect(r, p.id).toBeTruthy();
      expect(r[1] === '–' ? null : num(r[1]), `${p.id} 月額`).toBe(p.priceJpy);
      const [count, per] = r[2].split('/').map((x) => x.trim());
      if (p.monthly !== null) {
        expect(per).toBe('月');
        expect(num(count)).toBe(p.monthly);
      } else {
        expect(per).toBe('日');
        expect(num(count)).toBe(p.daily);
      }
      expect(num(r[3]), `${p.id} 分間`).toBe(p.perMinute);
      expect(r[4]).toBe(p.watermark ? 'あり' : 'なし');
    }
  });

  it('LP・docs は料金をハードコードせず /api/plans から描画する', () => {
    const lp = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
    const docs = readFileSync(new URL('../public/docs.html', import.meta.url), 'utf8');
    for (const html of [lp, docs]) {
      expect(html).not.toMatch(/¥(980|2,980|9,800)/);
      expect(html).not.toMatch(/(10,000|100,000|500,000) 枚/);
    }
    const app = readFileSync(new URL('../public/assets/app.js', import.meta.url), 'utf8');
    expect(app).toContain("fetch('/api/plans')");
  });

  it('plan_required（403）が表どおり: scale=2 は Hobby 以上', async () => {
    const { get } = await makeApp();
    const status = async (key?: string) =>
      (await get(`/api/og?${q({ title: 'scale', scale: '2', ...(key ? { key } : {}) })}`)).status;
    expect(await status()).toBe(403);
    expect(await status(FREE_KEY)).toBe(403);
    expect(await status(HOBBY_KEY)).toBe(200);
    expect(await status(PRO_KEY)).toBe(200);
  });
});
