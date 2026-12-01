import { test, expect, fillBase, shotsDir } from './fixtures';

test.describe('popup', () => {
  test('opens with title and 3 platform tabs', async ({ openPopup }) => {
    const page = await openPopup();
    await expect(page.getByRole('heading', { name: 'Tedori' })).toBeVisible();
    for (const id of ['mercari', 'rakuma', 'yahoo']) await expect(page.getByTestId(`platform-${id}`)).toBeVisible();
    await expect(page.getByTestId('price-input')).toBeFocused();
    await expect(page.getByTestId('payout')).toHaveText('—');
  });

  test('calculates mercari / yahoo instantly (criteria 3, 4)', async ({ openPopup }) => {
    const page = await openPopup();
    await fillBase(page);
    await expect(page.getByTestId('fee')).toHaveText('-¥300');
    await expect(page.getByTestId('payout')).toHaveText('¥2,490');
    await expect(page.getByTestId('profit')).toHaveText('¥1,490');
    await expect(page.getByTestId('margin')).toHaveText('49.7%');
    await page.screenshot({ path: `${shotsDir}/popup-calc-mercari.png` });

    await page.getByTestId('platform-yahoo').click();
    await expect(page.getByTestId('fee')).toHaveText('-¥150');
    await expect(page.getByTestId('payout')).toHaveText('¥2,640');
    await expect(page.getByTestId('profit')).toHaveText('¥1,640');

    // 入力のたびに即時更新
    await page.getByTestId('price-input').fill('４０００');
    await expect(page.getByTestId('payout')).toHaveText('¥3,590');
  });

  test('shows loss with text (criterion 5)', async ({ openPopup }) => {
    const page = await openPopup();
    await page.getByTestId('price-input').fill('300');
    await page.getByTestId('shipping-select').selectOption('takkyubin-60');
    await expect(page.getByTestId('loss')).toContainText('赤字');
    await expect(page.getByTestId('profit')).toHaveClass(/profit-neg/);
    const color = await page.getByTestId('profit').evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe('rgb(214, 69, 93)'); // --color-negative #D6455D
    await page.screenshot({ path: `${shotsDir}/popup-loss.png` });
  });

  test('saves history, persists, restores (criterion 6)', async ({ openPopup }) => {
    const page = await openPopup();
    await fillBase(page);
    await page.getByTestId('memo-input').fill('ニット');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('history-row')).toHaveCount(1);
    await page.reload();
    await expect(page.getByTestId('history-row')).toHaveCount(1);
    await expect(page.getByTestId('history-row')).toContainText('ニット');
    await expect(page.getByTestId('price-input')).toHaveValue('');
    await page.getByTestId('history-row').getByRole('button', { name: /復元/ }).click();
    await expect(page.getByTestId('price-input')).toHaveValue('3000');
    await expect(page.getByTestId('cost-input')).toHaveValue('1000');
    await expect(page.getByTestId('shipping-select')).toHaveValue('nekopos');
    await expect(page.getByTestId('memo-input')).toHaveValue('ニット');
    await expect(page.getByTestId('payout')).toHaveText('¥2,490');
    // 削除
    await page.getByTestId('history-remove').click();
    await expect(page.getByTestId('history-row')).toHaveCount(0);
  });

  test('free plan caps history at 10 (criterion 7)', async ({ openPopup }) => {
    const page = await openPopup();
    await fillBase(page);
    for (let i = 1; i <= 11; i++) {
      await page.getByTestId('memo-input').fill(`item ${i}`);
      await page.getByTestId('save').click();
      await expect(page.getByTestId('history-row').first()).toContainText(`item ${i}`);
    }
    await expect(page.getByTestId('history-row')).toHaveCount(10);
    await expect(page.getByTestId('history-limit')).toContainText('無料版は直近10件まで');
    await expect(page.getByText('item 1', { exact: true })).toHaveCount(0);
    await page.screenshot({ path: `${shotsDir}/popup-history-limit.png`, fullPage: true });
  });

  test('applies pendingPrice from the context menu (criterion 12)', async ({ serviceWorker, openPopup }) => {
    await serviceWorker.evaluate(async () => {
      await chrome.storage.session.set({ pendingPrice: 12800 });
      await chrome.action.setBadgeText({ text: '¥' });
    });
    const page = await openPopup();
    await expect(page.getByTestId('price-input')).toHaveValue('12800');
    await expect(page.getByTestId('fee')).toHaveText('-¥1,280');
    const badge = await serviceWorker.evaluate(() => chrome.action.getBadgeText({}));
    expect(badge).toBe('');
    const left = await serviceWorker.evaluate(() => chrome.storage.session.get('pendingPrice'));
    expect(left).toEqual({});
  });

  test('context menu is registered', async ({ serviceWorker }) => {
    // contextMenus には一覧を読む API がないため、副作用のない update が成功する（= 存在する）ことで確認する
    await expect
      .poll(() =>
        serviceWorker.evaluate(
          () =>
            new Promise<string>((resolve) => {
              chrome.contextMenus.update('tedori-calc', {}, () => resolve(chrome.runtime.lastError?.message ?? 'ok'));
            }),
        ),
      )
      .toBe('ok');
    // 存在しない id では失敗する（判定方法自体の確認）
    const missing = await serviceWorker.evaluate(
      () =>
        new Promise<string>((resolve) => {
          chrome.contextMenus.update('nope', {}, () => resolve(chrome.runtime.lastError?.message ?? 'ok'));
        }),
    );
    expect(missing).not.toBe('ok');
  });
});
