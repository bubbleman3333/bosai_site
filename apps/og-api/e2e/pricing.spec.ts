import { expect, test } from '@playwright/test';

test('5. 料金表が /api/plans と一致、事前登録（不正メール → エラー、正常 → 完了、Esc で閉じてフォーカスが戻る）', async ({ page, request }) => {
  const plans = (await (await request.get('/api/plans')).json()).plans as Array<{ id: string; priceJpy: number; monthly: number; perMinute: number }>;
  await page.goto('/#pricing');
  for (const p of plans.filter((x) => x.id !== 'demo')) {
    const card = page.locator(`.plan[data-plan="${p.id}"]`);
    await expect(card.locator('[data-k="price"]')).toContainText(`¥${p.priceJpy.toLocaleString('ja-JP')}`);
    await expect(card.locator('[data-k="monthly"]')).toContainText(`${p.monthly.toLocaleString('ja-JP')} 枚`);
    await expect(card.locator('[data-k="perMinute"]')).toContainText(`${p.perMinute} リクエスト`);
  }
  const btn = page.locator('[data-waitlist="pro"]');
  await btn.click();
  await expect(page.locator('#waitlist-dialog')).toBeVisible();
  // ブラウザの形式チェックは通るがサーバ側で弾かれるメール
  await page.fill('#wl-email', 'user@localhost');
  await page.click('#wl-submit');
  await expect(page.locator('#wl-error')).toBeVisible();
  await expect(page.locator('#wl-error')).toContainText('メールアドレス');
  await page.fill('#wl-email', `e2e-${Date.now()}@example.com`);
  await page.click('#wl-submit');
  await expect(page.locator('#wl-success')).toBeVisible();
  await expect(page.locator('#wl-success')).toHaveText('登録しました。公開時にお知らせします。');
  await page.keyboard.press('Escape');
  await expect(page.locator('#waitlist-dialog')).toBeHidden();
  await expect(btn).toBeFocused();
});
