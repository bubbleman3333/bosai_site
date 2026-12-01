import { expect, test } from '@playwright/test';
import { clickDownload, jpegSize, loadFigure, makeFigurePng, openTab, pickSize, pngInfo, trackExternal } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  // 印刷ダイアログは開かず、呼ばれたことだけを記録する
  await page.addInitScript(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed++;
    };
  });
});

test('読み込み→サイズ選択→調整→L 判に面付け→JPEG（L 判の比率）・PDF・印刷レイアウト。外部通信は 0 件', async ({ page }) => {
  const external = trackExternal(page);
  await page.goto('./');
  await expect(page.locator('.local-badge')).toContainText('写真は外部に送信しません');
  await loadFigure(page);
  // サイズ: パスポート
  await pickSize(page, /パスポート/);
  await expect(page.getByTestId('current-spec')).toHaveText('パスポート 縦45×横35mm');
  await expect(page.getByTestId('spec-info')).toContainText('外務省');
  await expect(page.getByTestId('spec-info')).toContainText('申請先の最新の案内を確認');
  // 調整: 拡大・傾き
  await openTab(page, '位置');
  await page.getByTestId('zoom').fill('130');
  await expect(page.getByTestId('editor')).toHaveAttribute('data-zoom', '1.300');
  await page.getByTestId('rotate').fill('2');
  await expect(page.getByTestId('editor')).toHaveAttribute('data-rot', '2.0');
  // 印刷・保存
  await openTab(page, '印刷・保存');
  await expect(page.getByTestId('paper')).toHaveValue('l');
  await expect(page.getByTestId('sheet-preview')).toHaveAttribute('data-cells', '4');
  await expect(page.getByTestId('sheet-info')).toContainText('4 枚');
  await expect(page.getByTestId('dpi')).toContainText('書き出す画像: 1051 × 1500 px（300 dpi）');
  const jpg = await clickDownload(page, /L 判の画像を保存/);
  expect(jpg.filename).toBe('shoumei-l-passport-35x45.jpg');
  const size = jpegSize(jpg.bytes);
  expect(size).toEqual({ width: 1051, height: 1500 });
  expect(size.height / size.width).toBeCloseTo(127 / 89, 2);
  // PDF
  const pdf = await clickDownload(page, 'PDF を保存');
  const text = pdf.bytes.toString('latin1');
  expect(text.startsWith('%PDF-1.4')).toBe(true);
  expect(text).toContain('/MediaBox [0 0 252.283 360.000]');
  expect(text).toContain('/Width 1051 /Height 1500');
  // 印刷: 用紙と同じ mm の画像 1 枚と @page
  await page.getByRole('button', { name: '印刷する' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  const img = page.locator('#print-area img');
  await expect(img).toHaveCount(1);
  expect(await img.evaluate((e: HTMLImageElement) => [e.style.width, e.style.height])).toEqual(['89mm', '127mm']);
  expect(await page.locator('#print-page').textContent()).toBe('@page{size:89mm 127mm;margin:0}');
  await page.emulateMedia({ media: 'print' });
  await expect(img).toBeVisible();
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('#app')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  expect(external).toEqual([]);
});

test('2L 判・はがき・A4 の枚数、向きの指定、枚数の指定、PNG の寸法（2L 判）', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  await openTab(page, '印刷・保存');
  const cells = page.getByTestId('sheet-preview');
  await expect(cells).toHaveAttribute('data-cells', '6');
  await expect(cells).toHaveAttribute('data-landscape', '1');
  await page.getByLabel('用紙の向き').selectOption('portrait');
  await expect(cells).toHaveAttribute('data-cells', '4');
  await page.getByLabel('用紙の向き').selectOption('auto');
  await page.getByTestId('paper').selectOption('2l');
  await expect(cells).toHaveAttribute('data-cells', '12');
  await page.getByTestId('paper').selectOption('hagaki');
  await expect(cells).toHaveAttribute('data-cells', '9');
  await page.getByTestId('paper').selectOption('a4');
  await expect(cells).toHaveAttribute('data-cells', '36');
  await page.getByTestId('count').selectOption('8');
  await expect(cells).toHaveAttribute('data-cells', '8');
  await page.getByTestId('paper').selectOption('2l');
  await page.getByTestId('count').selectOption('0');
  await page.getByLabel('画像の形式').selectOption('png');
  const png = await clickDownload(page, /2L 判の画像を保存（PNG）/);
  expect(png.filename).toBe('shoumei-2l-rirekisho-30x40.png');
  const info = pngInfo(png.bytes);
  expect([info.width, info.height]).toEqual([1500, 2102]);
  // 余白は白（広告や画面の色は入らない）
  expect(info.px(2, 2)).toEqual([255, 255, 255]);
});

test('異なるサイズの混在: 履歴書 2 枚＋パスポート 2 枚を L 判に', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  await openTab(page, '印刷・保存');
  await page.getByText('違うサイズを同じ用紙に並べる').click();
  await page.getByRole('button', { name: '＋ サイズを追加' }).click();
  await page.getByLabel('追加 1 のサイズ').selectOption('passport');
  await expect(page.getByTestId('sheet-preview')).toHaveAttribute('data-cells', '4');
  await expect(page.getByTestId('sheet-info')).not.toContainText('入りきりません');
  await page.getByLabel('枚数', { exact: true }).last().fill('6');
  await expect(page.getByTestId('sheet-info')).toContainText('入りきりません');
  const jpg = await clickDownload(page, /L 判の画像を保存/);
  expect(jpegSize(jpg.bytes)).toEqual(expect.objectContaining({ width: expect.any(Number) }));
  const s = jpegSize(jpg.bytes);
  expect([s.width, s.height].sort()).toEqual([1051, 1500]);
});

test('写真 1 枚の保存（PNG）: 規格の px、背景を白、モノクロ', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  await pickSize(page, /運転免許証/);
  await openTab(page, '背景');
  await page.getByRole('button', { name: '背景を自動で選ぶ' }).click();
  await expect(page.locator('.toast')).toContainText('背景として');
  await openTab(page, '印刷・保存');
  await page.getByLabel('画像の形式').selectOption('png');
  let one = await clickDownload(page, '写真 1 枚を保存');
  expect(one.filename).toBe('shoumei-menkyo-24x30mm.png');
  let info = pngInfo(one.bytes);
  expect([info.width, info.height]).toEqual([283, 354]);
  // 上の角は背景（白）、中央は顔（白ではない）
  expect(info.px(3, 3)).toEqual([255, 255, 255]);
  expect(info.px(info.width - 4, 3)).toEqual([255, 255, 255]);
  const face = info.px(Math.round(info.width / 2), Math.round(info.height * 0.42));
  expect(face).not.toEqual([255, 255, 255]);
  // 青い背景
  await openTab(page, '背景');
  await page.getByRole('radio', { name: '青' }).check();
  await openTab(page, '印刷・保存');
  one = await clickDownload(page, '写真 1 枚を保存');
  expect(pngInfo(one.bytes).px(3, 3)).toEqual([169, 200, 232]);
  // モノクロ
  await openTab(page, '明るさ・色');
  await page.getByTestId('mono').check();
  await openTab(page, '印刷・保存');
  one = await clickDownload(page, '写真 1 枚を保存');
  info = pngInfo(one.bytes);
  const [r, g, b] = info.px(Math.round(info.width / 2), Math.round(info.height * 0.42));
  expect(r).toBe(g);
  expect(g).toBe(b);
  // 背景の処理をやめると元の水色に戻る
  await openTab(page, '背景');
  await page.getByRole('button', { name: /背景の処理をやめる/ }).click();
  await openTab(page, '明るさ・色');
  await page.getByTestId('mono').uncheck();
  await openTab(page, '印刷・保存');
  one = await clickDownload(page, '写真 1 枚を保存');
  const corner = pngInfo(one.bytes).px(3, 3);
  expect(corner[2]).toBeGreaterThan(corner[0] + 20);
});

test('ブラシで背景にする・元に戻す', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  await openTab(page, '背景');
  await page.getByRole('radio', { name: '背景にする' }).check();
  await page.getByTestId('editor').scrollIntoViewIfNeeded();
  const box = (await page.getByTestId('editor').boundingBox())!;
  // 枠の左上あたりをなぞる
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.22, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: /背景の処理をやめる/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: '↶ 元に戻す' })).toBeEnabled();
  await page.getByRole('button', { name: '↶ 元に戻す' }).click();
  await expect(page.getByRole('button', { name: /背景の処理をやめる/ })).toBeDisabled();
});

test('解像度の表示と不足の警告', async ({ page }) => {
  await page.goto('./');
  // 小さい画像（240×320）を履歴書に → 約 203 dpi（やや不足）、拡大すると不足
  await loadFigure(page, makeFigurePng(240, 320));
  await openTab(page, '印刷・保存');
  const dpi = page.getByTestId('dpi');
  await expect(dpi).toHaveAttribute('data-dpi', '203');
  await expect(dpi).toHaveClass(/fair/);
  await openTab(page, '位置');
  await page.getByTestId('zoom').fill('200');
  await openTab(page, '印刷・保存');
  await expect(dpi).toHaveClass(/low/);
  await expect(dpi).toContainText('不足しています');
});

test('キーボード操作と元に戻す・やり直す', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  const ed = page.getByTestId('editor');
  await ed.focus();
  await page.keyboard.press(']');
  await page.keyboard.press(']');
  await expect(ed).toHaveAttribute('data-rot', '1.0');
  await page.keyboard.press('Shift+=');
  await expect(ed).toHaveAttribute('data-zoom', '1.100');
  await page.keyboard.press('Control+z');
  await expect(ed).toHaveAttribute('data-zoom', '1.000');
  await page.keyboard.press('Control+z');
  await expect(ed).toHaveAttribute('data-rot', '0.5');
  await page.keyboard.press('Control+Shift+z');
  await expect(ed).toHaveAttribute('data-rot', '1.0');
  // ドラッグで動かしても元に戻せる
  await ed.scrollIntoViewIfNeeded();
  const box = (await ed.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('設定は記憶し、写真は既定で保存しない。オンにすると端末内に保存して続きから', async ({ page }) => {
  await page.goto('./');
  await loadFigure(page);
  await pickSize(page, /マイナンバーカード/);
  await openTab(page, '印刷・保存');
  await page.getByTestId('paper').selectOption('2l');
  await page.waitForTimeout(1200);
  const values = await page.evaluate(() => Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) ?? '']));
  expect(values.some(([, v]) => v.includes('data:image'))).toBe(false);
  expect(values.map(([k]) => k)).not.toContain('shoumei:v1:photo');
  await page.reload();
  await expect(page.getByRole('heading', { name: '写真を選ぶ' })).toBeVisible();
  await expect(page.getByTestId('editor')).toHaveCount(0);
  await expect(page.locator('.loader-size')).toContainText('マイナンバーカード');
  // 写真の保存をオン
  await loadFigure(page);
  await page.getByTestId('save-photo').check();
  await expect.poll(() => page.evaluate(() => (localStorage.getItem('shoumei:v1:photo') ?? '').includes('data:image/jpeg'))).toBe(true);
  await page.reload();
  await expect(page.getByTestId('editor')).toBeVisible();
  await openTab(page, '印刷・保存');
  await expect(page.getByTestId('paper')).toHaveValue('2l');
  // オフにすると消える
  await page.getByTestId('save-photo').uncheck();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('shoumei:v1:photo'))).toBeNull();
});

test('自由サイズ（mm）', async ({ page }) => {
  await page.goto('./jiyuu-size/');
  await expect(page.getByRole('radio', { name: /自由サイズ/ })).toBeChecked();
  await page.getByTestId('custom-w').fill('40');
  await page.getByTestId('custom-h').fill('50');
  await loadFigure(page);
  await expect(page.getByTestId('current-spec')).toHaveText('自由サイズ 縦50×横40mm');
  await openTab(page, '印刷・保存');
  await page.getByLabel('画像の形式').selectOption('png');
  const one = await clickDownload(page, '写真 1 枚を保存');
  const info = pngInfo(one.bytes);
  expect([info.width, info.height]).toEqual([472, 591]);
});

test('ダークモードは画面だけ。広告は既定で出ない', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('画面の色').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(19, 21, 24)');
  await loadFigure(page);
  await openTab(page, '印刷・保存');
  await page.getByLabel('画像の形式').selectOption('png');
  const png = await clickDownload(page, /L 判の画像を保存/);
  expect(pngInfo(png.bytes).px(1, 1)).toEqual([255, 255, 255]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
  await expect(page.locator('script[src*="googlesyndication"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('ドラッグ＆ドロップで読み込む・画像以外は案内を出す', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('file').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.getByRole('alert')).toContainText('画像ファイル');
  const b64 = makeFigurePng(300, 400).toString('base64');
  const dt = await page.evaluateHandle((b) => {
    const bin = atob(b);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const d = new DataTransfer();
    d.items.add(new File([u], 'drop.png', { type: 'image/png' }));
    return d;
  }, b64);
  await page.locator('.loader').dispatchEvent('drop', { dataTransfer: dt });
  await expect(page.getByTestId('editor')).toBeVisible();
});
