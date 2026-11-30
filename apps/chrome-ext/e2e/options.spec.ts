import { test, expect, shotsDir } from './fixtures';

test.describe('options', () => {
  test('rate change is reflected in popup and reset restores it (criterion 11)', async ({ openOptions, openPopup }) => {
    const opt = await openOptions();
    await opt.getByTestId('rate-mercari').fill('8');
    await expect(opt.getByTestId('status')).toContainText('保存しました');

    const popup = await openPopup();
    await popup.getByTestId('price-input').fill('3000');
    await expect(popup.getByTestId('fee')).toHaveText('-¥240');

    opt.once('dialog', (d) => void d.accept());
    await opt.getByTestId('reset-defaults').click();
    await expect(opt.getByTestId('rate-mercari')).toHaveValue('10');
    // 開いたままのポップアップにも反映される
    await expect(popup.getByTestId('fee')).toHaveText('-¥300');
  });

  test('custom shipping presets are capped at 3 on free', async ({ openOptions, openPopup }) => {
    const opt = await openOptions();
    const items = [['クリックポスト', '185'], ['定形外', '300'], ['レターパック', '430']];
    for (const [i, [name, amount]] of items.entries()) {
      await opt.getByTestId('preset-name').fill(name);
      await opt.getByTestId('preset-amount').fill(amount);
      await opt.getByTestId('preset-add').click();
      await expect(opt.getByTestId('preset-row-custom')).toHaveCount(i + 1);
    }
    await expect(opt.getByTestId('preset-row-custom')).toHaveCount(3);
    await expect(opt.getByTestId('preset-limit')).toBeVisible();
    await expect(opt.getByTestId('preset-add')).toHaveCount(0);
    await opt.screenshot({ path: `${shotsDir}/options.png`, fullPage: true });

    const popup = await openPopup();
    await expect(popup.getByTestId('shipping-select').locator('option', { hasText: 'クリックポスト' })).toHaveCount(1);
  });
});
