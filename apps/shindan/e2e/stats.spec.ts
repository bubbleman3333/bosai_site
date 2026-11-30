import { test, expect, answerAll, plan } from './helpers';

const sample = {
  updatedAt: '2026-11-20T00:00:00+09:00',
  total: 1000,
  counts: { 'go-say': 62, 'go-dig': 80, 'go-buy': 90, 'say-go': 70, 'say-dig': 100, 'say-buy': 60, 'dig-go': 75, 'dig-say': 120, 'dig-buy': 85, 'buy-go': 88, 'buy-say': 95, 'buy-dig': 75 },
};

test('みんなの結果: 初期値（total 0）では出ない', async ({ page }) => {
  await page.goto('/t/go-say/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('実況インコ');
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('stats')).toHaveCount(0);
});

test('みんなの結果: テスト用データで表示・自分のタイプを強調', async ({ page }) => {
  await page.route('**/stats.json', (r) => r.fulfill({ json: sample }));
  await answerAll(page, plan('go', 'say'));
  const block = page.getByTestId('stats');
  await expect(block).toBeVisible();
  await expect(page.getByTestId('stats-mine')).toHaveText('実況インコ: 全体の 6.2%・12 タイプ中 11 番目に多い');
  await expect(block.locator('li')).toHaveCount(12);
  await expect(block.locator('li.is-me')).toContainText('実況インコ');
  await expect(block).toContainText('2026年11月20日時点・1,000人の結果');
  // 図鑑にも出る（強調なし）
  await page.goto('/types/');
  await expect(page.getByTestId('stats')).toBeVisible();
  await expect(page.getByTestId('stats-mine')).toHaveCount(0);
});
