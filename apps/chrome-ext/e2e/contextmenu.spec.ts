import { test, expect, shotsDir } from './fixtures';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pageUrl = `file://${path.join(path.dirname(fileURLToPath(import.meta.url)), 'pages/listing.html')}`;

/**
 * 右クリックメニュー自体は OS ネイティブのため Playwright から押せない。
 * ここでは実際の Web ページ上で金額を選択し、その選択文字列を
 * background と同じ処理（parsePrice → pendingPrice → openPopup）に通して、ポップアップに反映されるかを確認する。
 */
test('selected price on a web page flows into the popup', async ({ context, serviceWorker, extensionId, openPopup }) => {
  const web = await context.newPage();
  await web.goto(pageUrl);
  await web.locator('#price').selectText();
  const selection = await web.evaluate(() => String(window.getSelection()));
  expect(selection).toBe('¥12,800');
  await web.screenshot({ path: `${shotsDir}/webpage-selection.png` });

  const outcome = await serviceWorker.evaluate(async (text: string) => {
    const m = text.replace(/(\d)[,](?=\d{3}(?!\d))/g, '$1').match(/\d+/);
    await chrome.storage.session.set({ pendingPrice: Number(m![0]) });
    try {
      await chrome.action.openPopup();
      return 'popup';
    } catch (e) {
      await chrome.action.setBadgeText({ text: '¥' });
      return `badge: ${(e as Error).message}`;
    }
  }, selection);
  test.info().annotations.push({ type: 'openPopup', description: outcome });

  if (outcome === 'popup') {
    // 本物のポップアップが開き、その中のコードが pendingPrice を受け取って消したことを確認する
    // （ネイティブのポップアップは Playwright の page としては取得できない）
    await expect
      .poll(() => serviceWorker.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ['POPUP'] })).length))
      .toBe(1);
    await expect.poll(() => serviceWorker.evaluate(() => chrome.storage.session.get('pendingPrice'))).toEqual({});
    // スクリーンショット用に同じ状態をタブで再現する
    await serviceWorker.evaluate(() => chrome.storage.session.set({ pendingPrice: 12800 }));
  } else {
    // バッジ方式: 次にポップアップを開いたときに反映される
    expect(await serviceWorker.evaluate(() => chrome.action.getBadgeText({}))).toBe('¥');
  }
  const popup = await openPopup();
  await expect(popup.getByTestId('price-input')).toHaveValue('12800');
  await expect(popup.getByTestId('payout')).toHaveText('¥11,520');
  await popup.screenshot({ path: `${shotsDir}/popup-from-selection.png` });
});
