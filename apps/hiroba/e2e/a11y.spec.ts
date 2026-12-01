import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: ホーム・作成・幹事の各タブ・参加者・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.clock.setFixedTime(NOW);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'イベントを作る' })).toBeVisible();
    await check(page, 'ホーム（初回）');
    await page.getByRole('button', { name: '＋ イベントを作る' }).click();
    await page.getByRole('button', { name: /^12月18日/ }).click();
    await page.locator('summary', { hasText: '連続した日をまとめて追加' }).click();
    await page.getByLabel('タイトル').fill('');
    await page.getByRole('button', { name: '作成して共有へ' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await check(page, '作成');
    await page.getByRole('button', { name: 'やめる' }).click();
    await page.getByRole('button', { name: 'サンプルで試す' }).click();
    for (const t of ['集計', '共有', '取り込み', '参加者', '決定']) {
      await tab(page, t);
      if (t === '決定') await page.locator('.decide-list label').first().click();
      await check(page, `幹事: ${t}`);
    }
    const url = await page.getByRole('tab', { name: /共有/ }).click().then(() => page.getByTestId('share-url').inputValue());
    await page.getByRole('button', { name: '削除' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, '削除ダイアログ');
    await page.keyboard.press('Escape');
    await page.goto(url);
    await page.getByLabel('お名前').fill('テスト');
    await page.getByRole('button', { name: 'すべて ○' }).click();
    await check(page, '参加者: 回答');
    await page.getByRole('button', { name: '回答を更新する' }).or(page.getByRole('button', { name: '回答する' })).click();
    await expect(page.getByTestId('answer-code')).toBeVisible();
    await check(page, '参加者: 回答コード');
    await page.goto('./?v=ev&id=nothing');
    await check(page, '見つからない');
    await page.goto('./');
    await page.keyboard.press('?');
    await check(page, 'キーボード操作');
    await page.goto('pta/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
