import { expect, test } from '@playwright/test';
import { readZip } from '../src/lib/zip.ts';
import { clickDownload, decodePng, decodeRgb, decodeSvg, pdfInfo } from './helpers.ts';

test('サンプル CSV → ZIP（PNG）: 全件デコードすると内容が一致・ファイル名・一覧.csv', async ({ page }) => {
  await page.goto('./ikkatsu/');
  await expect(page.getByRole('tab', { name: 'まとめて作る' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'サンプルを入れる' }).click();
  await expect(page.getByTestId('batch-summary')).toContainText('4 件（1 行目は見出しとして読み飛ばしました）');
  await expect(page.locator('.thumbs img')).toHaveCount(4);
  await page.getByLabel('大きさ', { exact: true }).selectOption('512');
  const { bytes, filename } = await clickDownload(page, 'ZIP で保存');
  expect(filename).toMatch(/^qrin-batch-\d{8}-\d{4}\.zip$/);
  const files = readZip(bytes);
  expect(files.map((f) => f.name)).toEqual(['001-menu.png', '002-reserve.png', '003-wifi.png', '004-table-01.png', '一覧.csv']);
  expect(files.every((f) => f.crcOk)).toBe(true);
  const expected = ['https://example.com/menu', 'https://example.com/reserve', 'WIFI:T:WPA;S:Guest;P:welcome123;;', 'テーブル 1 番'];
  for (const [i, e] of expected.entries()) expect(decodePng(files[i].data)).toBe(e);
  const index = new TextDecoder().decode(files[4].data);
  expect(index).toContain('"001-menu.png","https://example.com/menu","メニュー"');
  await expect(page.getByTestId('batch-report')).toContainText('4 件すべて読み取り OK');
});

test('貼り付け（タブ区切り）→ ZIP（SVG）', async ({ page }) => {
  await page.goto('./ikkatsu/');
  await page.getByLabel(/一覧（CSV/).fill('https://a.example\tA 店\nhttps://b.example\tB 店');
  await expect(page.getByTestId('batch-summary')).toHaveText('2 件');
  await page.getByLabel('ZIP の中身').selectOption('svg');
  const files = readZip((await clickDownload(page, 'ZIP で保存')).bytes);
  expect(files.map((f) => f.name)).toEqual(['001-A 店.svg', '002-B 店.svg', '一覧.csv']);
  const svg = new TextDecoder().decode(files[0].data);
  expect(svg).toContain('A 店'); // ラベル
  expect(await decodeSvg(page, svg)).toBe('https://a.example');
});

test('CSV ファイル（Shift_JIS）→ A4 PDF（ラベル付き・複数ページ）', async ({ page }) => {
  await page.goto('./ikkatsu/');
  const rows = ['内容,ラベル', ...Array.from({ length: 14 }, (_, i) => `https://example.com/t/${i + 1},テーブル ${i + 1}`)].join('\r\n');
  // Excel が出力する Shift_JIS の CSV を再現（ブラウザの TextDecoder で作る）
  const sjis = await page.evaluate((s) => {
    // 「テーブル」「内容」「ラベル」だけなので、エンコード表を簡易に作る
    const map: Record<string, number[]> = { 内: [0x93, 0xe0], 容: [0x97, 0x65], ラ: [0x83, 0x89], ベ: [0x83, 0x78], ル: [0x83, 0x8b], テ: [0x83, 0x65], ー: [0x81, 0x5b], ブ: [0x83, 0x75] };
    const out: number[] = [];
    for (const ch of s) out.push(...(map[ch] ?? [ch.charCodeAt(0)]));
    // 変換が正しいか、ブラウザの Shift_JIS デコーダーで確かめる
    if (new TextDecoder('shift_jis').decode(new Uint8Array(out)) !== s) throw new Error('sjis');
    return out;
  }, rows);
  await page.getByTestId('csv-file').setInputFiles({ name: 'list.csv', mimeType: 'text/csv', buffer: Buffer.from(sjis) });
  await expect(page.getByTestId('batch-summary')).toContainText('14 件');
  await expect(page.locator('.thumbs img').first()).toHaveAttribute('alt', 'テーブル 1 の QR コード');
  await page.getByLabel('PDF の並べ方').selectOption('12');
  const { bytes } = await clickDownload(page, 'A4 の PDF で保存');
  const info = pdfInfo(bytes);
  expect(info.pages).toBe(2);
  expect(info.images).toHaveLength(14);
  expect(info.draws).toBe(14);
  expect(decodeRgb(info.images[0])).toBe('https://example.com/t/1');
  expect(decodeRgb(info.images[13])).toBe('https://example.com/t/14');
  await expect(page.getByTestId('batch-report')).toContainText('14 件すべて読み取り OK');
});

test('長すぎる行は作らずに知らせる・作るのデザインが使われる', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('前景（ドット）（16 進数）').fill('#ad1457');
  await page.getByRole('tab', { name: 'まとめて作る' }).click();
  await page.getByLabel(/一覧（CSV/).fill(`ok\n${'x'.repeat(3000)}`);
  await expect(page.getByTestId('batch-summary')).toContainText('長すぎて QR に入らない行: 2 行目');
  const files = readZip((await clickDownload(page, 'ZIP で保存')).bytes);
  expect(files.map((f) => f.name)).toEqual(['001-qr.png', '一覧.csv']);
  expect(decodePng(files[0].data)).toBe('ok');
  // 「デザインを変える」で作るタブへ
  await page.getByRole('button', { name: 'デザインを変える' }).click();
  await expect(page.getByRole('tab', { name: '作る', exact: true })).toHaveAttribute('aria-selected', 'true');
});
