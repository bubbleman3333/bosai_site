import { expect, test } from '@playwright/test';
import { current, makePng, open, setColor, tab } from './helpers.ts';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('変換: どの書き方でも入力でき、6 形式に変換・各欄から逆変換・スライダー', async ({ page }) => {
  await open(page);
  await expect(current(page)).toHaveText('#165e83');
  for (const [v, hex] of [
    ['rgb(255, 0, 0)', '#ff0000'],
    ['22 94 131', '#165e83'],
    ['hsl(120, 100%, 25%)', '#008000'],
    ['山吹色', '#f8b500'],
    ['tomato', '#ff6347'],
    ['cmyk(0%, 100%, 100%, 0%)', '#ff0000'],
  ]) {
    await setColor(page, v);
    await expect(current(page), v).toHaveText(hex);
  }
  await setColor(page, '#165e83');
  await expect(page.getByLabel('RGB', { exact: true })).toHaveValue('rgb(22, 94, 131)');
  await expect(page.getByLabel('HSL', { exact: true })).toHaveValue('hsl(200, 71%, 30%)');
  await expect(page.getByLabel('CMYK（近似）', { exact: true })).toHaveValue('cmyk(83%, 28%, 0%, 49%)');
  await expect(page.getByLabel('OKLCH', { exact: true })).toHaveValue(/^oklch\(/);
  await expect(page.locator('.cbar-name')).toHaveText('藍色');
  // 欄から逆変換
  const hsl = page.getByLabel('HSL', { exact: true });
  await hsl.fill('hsl(0, 100%, 50%)');
  await hsl.press('Enter');
  await expect(current(page)).toHaveText('#ff0000');
  await expect(page.getByLabel('HEX', { exact: true })).toHaveValue('#ff0000');
  // 読めない入力
  await page.getByLabel('色を入力（HEX・RGB・HSL・CMYK・OKLCH・色名）').fill('ぬるぽ');
  await page.getByLabel('色を入力（HEX・RGB・HSL・CMYK・OKLCH・色名）').press('Enter');
  await expect(page.locator('#cur-err')).toContainText('色として読めません');
  await expect(current(page)).toHaveText('#ff0000');
  // スライダー
  await page.getByLabel(/^G（緑）/).fill('255');
  await expect(current(page)).toHaveText('#ffff00');
  // コピー
  await page.locator('.cbar-actions').getByRole('button', { name: 'HEX をコピー' }).click();
  await expect(page.locator('.toast')).toContainText('コピーしました');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('#ffff00');
});

test('お気に入り・最近の色・パレット・キーボード操作', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: '☆ お気に入り' }).click();
  await expect(page.getByRole('group', { name: 'お気に入りの色' }).getByRole('button')).toHaveCount(1);
  await setColor(page, '#d7003a');
  await page.waitForTimeout(1100);
  await expect(page.getByRole('group', { name: '最近の色' }).getByRole('button', { name: /#165e83/ })).toBeVisible();
  await page.getByRole('group', { name: '最近の色' }).getByRole('button', { name: /#165e83/ }).click();
  await expect(current(page)).toHaveText('#165e83');
  // キーボード
  await page.locator('.card-h').first().click();
  await page.keyboard.press('3');
  await expect(page.getByRole('tab', { name: 'グラデーション' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('r');
  await expect(current(page)).not.toHaveText('#165e83');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // ランダムな色が「最近の色」に入るまで待つ（0.9 秒後に残す）
  await page.waitForTimeout(1000);
  await page.keyboard.press('/');
  await expect(page.locator('#cur-input')).toBeFocused();
  // 再読み込みしても残る
  await page.reload();
  await expect(page.getByRole('group', { name: 'お気に入りの色' }).getByRole('button')).toHaveCount(1);
});

test('配色: 7 種類・補色の値・パレットに追加', async ({ page }) => {
  await open(page);
  await setColor(page, '#ff0000');
  await tab(page, '配色');
  await expect(page.locator('.big-strip .sw')).toHaveCount(2);
  await expect(page.locator('.big-strip .sw').nth(1)).toHaveAccessibleName(/#00ffff/);
  await page.getByRole('radio', { name: 'トライアド' }).click();
  await expect(page.locator('.big-strip .sw')).toHaveCount(3);
  await expect(page.locator('.scheme-list li')).toHaveCount(7);
  await page.getByRole('button', { name: 'この配色をパレットに追加' }).click();
  await expect(page.locator('.toast')).toContainText('パレットに');
  await tab(page, '出力');
  await expect(page.locator('.pal-list')).toContainText('#00ff00');
});

test('グラデーション: 50〜950・2 色の補間と CSS', async ({ page }) => {
  await open(page);
  await tab(page, 'グラデーション');
  await expect(page.locator('.scale li')).toHaveCount(11);
  await expect(page.locator('.scale-sw', { hasText: '★' })).toContainText('#165e83');
  await page.getByLabel('段数').fill('3');
  await page.getByLabel('段数').press('Tab');
  await page.getByRole('radio', { name: 'sRGB（単純）' }).check();
  await page.getByLabel('終わりの色', { exact: true }).fill('#ffffff');
  await page.getByLabel('始まりの色（いまの色）', { exact: true }).fill('#000000');
  await expect(page.locator('.code-inline')).toHaveText('background: linear-gradient(90deg, #000000, #808080, #ffffff);');
  await page.getByRole('button', { name: 'Tailwind 設定に書き出す' }).click();
  await expect(page.getByRole('tab', { name: '出力' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('pre.code')).toContainText('950:');
});

test('コントラスト: 既知の比・判定・提案で AA を満たす', async ({ page }) => {
  await open(page);
  await tab(page, 'コントラスト');
  await page.getByLabel('文字色', { exact: true }).fill('#777777');
  await page.getByLabel('背景色', { exact: true }).fill('#ffffff');
  await expect(page.locator('#ct-ratio')).toHaveText('4.47:1');
  await expect(page.locator('.judge tr', { hasText: '通常の文字（AA）' })).toContainText('不合格');
  await expect(page.locator('.judge tr', { hasText: '大きな文字（AA）' })).toContainText('合格');
  await page.locator('.suggest li', { hasText: '文字色を AA（4.5:1）に' }).getByRole('button', { name: '使う' }).click();
  await expect(page.locator('.judge tr', { hasText: '通常の文字（AA）' })).toContainText('✓ 合格');
  await page.getByRole('button', { name: '文字色と背景色を入れ替える' }).click();
  await expect(page.getByLabel('文字色', { exact: true })).toHaveValue('#ffffff');
  await page.getByLabel('文字色', { exact: true }).fill('#000000');
  await expect(page.locator('#ct-ratio')).toHaveText(/:1$/);
  await page.getByLabel('背景色', { exact: true }).fill('#ffffff');
  await expect(page.locator('#ct-ratio')).toHaveText('21.00:1');
  await expect(page.locator('.ct-level')).toHaveText('AAA 合格');
});

test('色覚: 表・見分けにくい組み合わせ・画像のシミュレーション', async ({ page }) => {
  await open(page);
  await setColor(page, '#dc3232');
  await page.getByRole('button', { name: '＋ パレットに追加' }).click();
  await setColor(page, '#3ca03c');
  await page.getByRole('button', { name: '＋ パレットに追加' }).click();
  await tab(page, '色覚');
  await expect(page.locator('.cvd-table thead th')).toHaveCount(5);
  await expect(page.locator('.pairs')).toContainText('#dc3232');
  const png = await makePng(page, [['#ff0000', 0.5], ['#00aa00', 0.5]]);
  await page.locator('#cvd-img-h').locator('..').locator('..').locator('input[type=file]').setInputFiles({ name: 'rg.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.cvd-imgs canvas')).toHaveCount(5);
  const w = await page.locator('.cvd-imgs canvas').first().evaluate((c: HTMLCanvasElement) => c.width);
  expect(w).toBe(100);
});

test('色見本: 和色・JIS・CSS、検索・系統で絞り込み、押すといまの色', async ({ page }) => {
  await open(page);
  await tab(page, '色見本');
  const count = page.locator('.count');
  await expect(count).toHaveText(/^1\d\d 色$/);
  await page.getByLabel('名前・読み・HEX で探す').fill('あい');
  await expect(page.locator('.named-grid li').first()).toContainText('藍色');
  await page.getByRole('button', { name: '藍色 #165e83 をいまの色にする' }).click();
  await expect(current(page)).toHaveText('#165e83');
  await expect(page.locator('.named-grid li', { hasText: '藍色' }).getByRole('link', { name: '藍色の詳細' })).toHaveAttribute('href', '/bosai_site/iro/wairo/aiiro/');
  await page.getByLabel('名前・読み・HEX で探す').fill('');
  await page.getByLabel('色の系統').selectOption('blue');
  const n = Number((await count.textContent())!.replace(/\D/g, ''));
  expect(n).toBeGreaterThan(10);
  expect(n).toBeLessThan(60);
  await page.getByRole('radio', { name: 'Web 標準色名（CSS）' }).click();
  await page.getByLabel('色の系統').selectOption('all');
  await expect(count).toHaveText('148 色');
  await page.getByRole('radio', { name: 'JIS 慣用色名' }).click();
  await page.getByLabel('名前・読み・HEX で探す').fill('コバルト');
  await expect(page.locator('.named-grid li')).toHaveCount(1);
  await expect(page.getByText(/JIS Z 8102/).first()).toBeVisible();
});

test('画像から: 主要色を割合つきで抽出・画像を押して色を拾う・パレットへ', async ({ page }) => {
  await open(page);
  await tab(page, '画像から');
  const png = await makePng(page, [['#165e83', 0.6], ['#f8b500', 0.3], ['#fbfaf5', 0.1]]);
  await page.locator('#img-h').locator('..').locator('..').locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  const items = page.locator('.ext-list li');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('#165e83');
  await expect(items.nth(0)).toContainText('60%');
  await expect(items.nth(1)).toContainText('#f8b500');
  // 右端（生成りの色）を押す
  // 画像は object-fit: contain で表示される。右端の 10%（生成り）の位置を押す
  await page.locator('.img-canvas').scrollIntoViewIfNeeded();
  const box = (await page.locator('.img-canvas').boundingBox())!;
  const side = Math.min(box.width, box.height);
  await page.mouse.click(box.x + (box.width - side) / 2 + side * 0.95, box.y + box.height / 2);
  await expect(current(page)).toHaveText('#fbfaf5');
  await page.getByRole('button', { name: 'パレットを置きかえる' }).click();
  await tab(page, '出力');
  await expect(page.locator('.pal-list li')).toHaveCount(3);
});

test('出力: CSS 変数・Tailwind・JSON、パレットの保存と読み込み、ファイルと PNG', async ({ page }) => {
  await open(page);
  await tab(page, '出力');
  await expect(page.locator('pre.code')).toContainText('--brand-1: #165e83;');
  await page.getByLabel('変数名').fill('Main Color');
  await page.getByLabel('形式').selectOption('json');
  expect(JSON.parse((await page.locator('pre.code').textContent())!)['main-color']['1']).toBe('#165e83');
  await page.getByLabel('形式').selectOption('tailwind4');
  await expect(page.locator('pre.code')).toContainText('--color-main-color-1: #165e83;');
  // 並べ替え・削除
  await page.getByRole('button', { name: '#165e83 を後ろへ' }).click();
  await expect(page.locator('.pal-list li').nth(1)).toContainText('#165e83');
  await page.getByRole('button', { name: '#2b2b2b をパレットから削除' }).click();
  await expect(page.locator('.pal-list li')).toHaveCount(4);
  // 保存
  await page.getByLabel('パレットの名前').fill('コーポレート');
  await page.getByRole('button', { name: 'パレットを保存' }).click();
  await expect(page.locator('.saved-list li')).toHaveCount(1);
  await page.getByRole('button', { name: 'すべて消す' }).click();
  await expect(page.locator('.pal-list')).toHaveCount(0);
  await page.locator('.saved-list li').getByRole('button', { name: '開く' }).click();
  await expect(page.locator('.pal-list li')).toHaveCount(4);
  // ダウンロード
  const [d1] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ファイルで保存' }).click()]);
  expect(d1.suggestedFilename()).toBe('theme.css');
  const [d2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'パレット画像（PNG）' }).click()]);
  expect(d2.suggestedFilename()).toBe('main-color-palette.png');
});

test('ダークモードの切り替えが保存される', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /^表示:/ }).click();
  await page.getByRole('button', { name: /^表示:/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
