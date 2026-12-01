import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { clickDownload, makeQrPng } from './helpers.ts';

async function openRead(page: Page) {
  await page.goto('./yomitori/');
  await expect(page.getByRole('tab', { name: '読み取る' })).toHaveAttribute('aria-selected', 'true');
}

const upload = (page: Page, files: { name: string; buf: Buffer; mime?: string }[]) =>
  page.getByTestId('read-file').setInputFiles(files.map((f) => ({ name: f.name, mimeType: f.mime ?? 'image/png', buffer: f.buf })));

test('画像ファイルから URL を読み取り、開く前にドメインと安全確認を表示', async ({ page }) => {
  await openRead(page);
  await upload(page, [{ name: 'menu.png', buf: makeQrPng('https://www.example.com/menu?x=1', { pad: 80 }) }]);
  const r = page.getByTestId('result').first();
  await expect(r).toHaveAttribute('data-type', 'url');
  await expect(r.locator('.type-badge')).toHaveText('URL');
  await expect(r.getByTestId('url-line').locator('strong')).toHaveText('www.example.com');
  await expect(r.locator('.checks')).toContainText('目立った危険は見つかりませんでした');
  const open = r.getByRole('link', { name: 'このページを開く（新しいタブ）' });
  await expect(open).toHaveAttribute('href', 'https://www.example.com/menu?x=1');
  await expect(open).toHaveAttribute('rel', 'noopener noreferrer nofollow');
  await expect(open).toHaveAttribute('target', '_blank');
});

test('危険な URL: javascript: は開けない、偽装ドメインは確認してから', async ({ page }) => {
  await openRead(page);
  await upload(page, [
    { name: 'a.png', buf: makeQrPng('javascript:alert(1)') },
    { name: 'b.png', buf: makeQrPng('http://xn--pple-43d.com/login') },
  ]);
  const [b, a] = [page.getByTestId('result').nth(0), page.getByTestId('result').nth(1)];
  await expect(a).toContainText('危険なため開けません');
  await expect(a.getByRole('link', { name: /開く/ })).toHaveCount(0);
  await expect(b.locator('.checks .danger')).toContainText('国際化ドメイン');
  await expect(b.locator('.checks .warn')).toContainText('http://');
  await expect(b.getByRole('link', { name: /このページを開く/ })).toHaveCount(0);
  await b.getByRole('button', { name: '危険を理解したうえで開く…' }).click();
  await expect(b.getByRole('link', { name: /このページを開く/ })).toBeVisible();
});

test('Wi-Fi・連絡先（.vcf）・予定（.ics）・テキストを種類に合わせて表示', async ({ page }) => {
  await openRead(page);
  await upload(page, [
    { name: 'wifi.png', buf: makeQrPng('WIFI:T:WPA;S:Cafe\\;Guest;P:pa\\:ss;;') },
    { name: 'card.png', buf: makeQrPng('BEGIN:VCARD\nVERSION:3.0\nN:山田;太郎;;;\nFN:山田 太郎\nX-PHONETIC-LAST-NAME:やまだ\nTEL;TYPE=CELL:09012345678\nEMAIL:taro@example.com\nEND:VCARD') },
    { name: 'event.png', buf: makeQrPng('BEGIN:VEVENT\nSUMMARY:説明会\nDTSTART:20261210T140000\nEND:VEVENT') },
    { name: 'text.png', buf: makeQrPng('こんにちは\n2 行目') },
  ]);
  await expect(page.getByRole('heading', { name: /読み取り結果（4 件）/ })).toBeVisible();
  const byType = (t: string) => page.locator(`[data-testid=result][data-type=${t}]`);
  await expect(byType('wifi').getByTestId('wifi-ssid')).toHaveText('Cafe;Guest');
  await expect(byType('wifi').getByTestId('wifi-pass')).toHaveText('pa:ss');
  await expect(byType('contact').getByTestId('contact-name')).toContainText('山田 太郎');
  await expect(byType('contact').getByTestId('contact-name')).toContainText('やまだ');
  const [vcf] = await Promise.all([page.waitForEvent('download'), byType('contact').getByRole('button', { name: '連絡先を保存（.vcf）' }).click()]);
  expect(vcf.suggestedFilename()).toBe('contact.vcf');
  const vcfText = readFileSync((await vcf.path())!, 'utf8');
  expect(vcfText).toContain('FN:山田 太郎\r\n');
  expect(vcfText).toContain('TEL;TYPE=CELL:09012345678');
  await expect(byType('event').getByTestId('event-title')).toHaveText('説明会');
  await expect(byType('event')).toContainText('2026/12/10 14:00');
  const [ics] = await Promise.all([page.waitForEvent('download'), byType('event').getByRole('button', { name: /カレンダーに追加/ }).click()]);
  const icsText = readFileSync((await ics.path())!, 'utf8');
  expect(icsText).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(icsText).toContain('SUMMARY:説明会');
  await expect(byType('text').locator('.text-result')).toHaveText('こんにちは\n2 行目');
});

test('QR コードがない画像・画像以外のファイル', async ({ page }) => {
  await openRead(page);
  const img = new PNG({ width: 200, height: 120 });
  img.data.fill(240); // 無地の画像
  const blank = PNG.sync.write(img);
  await upload(page, [
    { name: 'blank.png', buf: blank },
    { name: 'memo.txt', buf: Buffer.from('hello'), mime: 'text/plain' },
  ]);
  await expect(page.locator('.result.fail')).toHaveCount(2);
  await expect(page.locator('.result.fail').first()).toContainText('QR コードが見つかりませんでした');
});

test('貼り付け（Ctrl+V）で読み取る・結果から「作る」へ', async ({ page }) => {
  await openRead(page);
  const b64 = makeQrPng('https://example.com/pasted').toString('base64');
  await page.evaluate(async (b64) => {
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u8], 'paste.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, b64);
  const r = page.getByTestId('result').first();
  await expect(r).toContainText('貼り付けた画像');
  await expect(r.getByTestId('raw')).toHaveText('https://example.com/pasted');
  await r.getByRole('button', { name: 'この内容で QR コードを作る' }).click();
  await expect(page.getByRole('tab', { name: '作る', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('URL', { exact: true })).toHaveValue('https://example.com/pasted');
});

test('アプリで作った PNG を「読み取る」に入れると同じ中身（作成→読み取りの往復）', async ({ page }) => {
  await page.goto('./wifi/');
  await page.getByLabel(/ネットワーク名/).fill('ゲスト用');
  await page.getByLabel('パスワード').fill('welcome;123');
  await expect(page.getByTestId('verify')).toHaveAttribute('data-status', 'ok');
  const { bytes } = await clickDownload(page, 'PNG を保存');
  await page.getByRole('tab', { name: '読み取る' }).click();
  await upload(page, [{ name: 'wifi.png', buf: bytes }]);
  const r = page.locator('[data-testid=result][data-type=wifi]');
  await expect(r.getByTestId('wifi-ssid')).toHaveText('ゲスト用');
  await expect(r.getByTestId('wifi-pass')).toHaveText('welcome;123');
  await r.getByRole('button', { name: 'この内容で QR コードを作る' }).click();
  await expect(page.getByLabel('パスワード')).toHaveValue('welcome;123');
});

test('カメラが使えないときはメッセージを出す', async ({ page }) => {
  await openRead(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: () => Promise.reject(new DOMException('denied', 'NotAllowedError')), enumerateDevices: async () => [] }, configurable: true });
  });
  await page.getByRole('button', { name: 'カメラで読み取る' }).click();
  await expect(page.getByRole('alert')).toContainText('カメラの使用が許可されていません');
});
