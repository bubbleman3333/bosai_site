import { test, expect, answerAll, plan } from './helpers';

test('9. あるあるチェックで「◯◯度」が変わり、シェア文に入る', async ({ page }) => {
  await answerAll(page, plan('go', 'say'));
  const boxes = page.getByRole('checkbox');
  await expect(boxes).toHaveCount(5);
  await expect(page.getByTestId('degree')).toHaveText('まだ伸びしろしかない');
  const x = page.getByRole('link', { name: 'X で共有' });
  expect(new URL((await x.getAttribute('href'))!).searchParams.get('text')).not.toContain('度');

  await page.getByRole('checkbox', { name: '開演前の会場の空気から実況している' }).check();
  await expect(page.getByTestId('degree')).toHaveText('実況インコ度 20%');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await boxes.nth(2).check();
  await expect(page.getByTestId('degree')).toHaveText('実況インコ度 80%');
  const text = new URL((await x.getAttribute('href'))!).searchParams.get('text');
  expect(text).toBe('わたしの推し活タイプは【実況インコ】でした！ 通う58%・叫ぶ42%・掘る0%・積む0% 実況インコ度80%');

  // 計測はシェア時に 1 回だけ
  await x.evaluate((a: HTMLAnchorElement) => {
    a.removeAttribute('target');
    a.addEventListener('click', (e) => e.preventDefault());
  });
  await x.click();
  await page.getByRole('button', { name: 'リンクをコピー', exact: true }).click();
  const ev = await page.evaluate(() => window.dataLayer!.filter((e) => e.event === 'aruaru_check'));
  expect(ev).toEqual([{ event: 'aruaru_check', type: 'go-say', count: 4 }]);
});

test('9. 訪問者ページはチェックなしで 5 個', async ({ page }) => {
  await page.goto('/t/go-say/');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.locator('.aruaru li')).toHaveCount(5);
  await expect(page.locator('.aruaru')).toContainText('「レポ待ってました」と言われるのがうれしい');
  // 環境変数なしのビルドではアフィリエイトはプレースホルダ
  await expect(page.locator('[data-affiliate] a').first()).toHaveAttribute('href', '#');
});
