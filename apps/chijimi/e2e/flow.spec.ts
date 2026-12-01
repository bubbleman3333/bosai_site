import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { sniff } from '../src/lib/format.ts';
import { extractExif, getJpegDpi, readExif } from '../src/lib/meta.ts';
import { readZip } from '../src/lib/zip.ts';
import { FX, isRed, openTab, outDims, pixelAt, saveSelected, upload, waitDone } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

const kb = async (page: import('@playwright/test').Page) => {
  const { bytes } = await saveSelected(page);
  return bytes.length;
};

test('圧縮: 画質を下げると小さくなり、削減率と比較スライダーが出る', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  await expect(page.getByTestId('engine-note')).toContainText('Web Worker');
  await expect(outDims(page)).toHaveText('2400×1600');
  await expect(page.getByTestId('out-pct')).toHaveText(/^−\d/);
  const q80 = await kb(page);
  expect(q80).toBeLessThan(readFileSync(FX('photo-gps.jpg')).length);
  await page.getByRole('button', { name: '小さく 60' }).click();
  await expect(page.getByTestId('quality-value')).toHaveText('60');
  await waitDone(page);
  await expect(page.getByTestId('out-format')).toHaveText('JPEG');
  await expect(page.getByTestId('sel-stats')).toContainText('画質 60');
  const q60 = await kb(page);
  expect(q60).toBeLessThan(q80);
  // 比較: スライダー（キーボードでも動く）で境目が動く
  const range = page.getByRole('slider', { name: /比較の境目/ });
  await range.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.cmp-after')).toHaveAttribute('style', /inset\(0px 0px 0px 0%\)|inset\(0 0 0 0%\)/);
  await page.getByRole('button', { name: '変換後', exact: true }).click();
  await expect(page.getByRole('button', { name: '変換後', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '等倍' }).click();
  await expect(page.locator('.compare-scroll')).toHaveClass(/zoomed/);
});

test('目標サイズ: 200KB 以下に収まる最高の画質を探す・小さすぎる目標は縮小して収める', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  await page.getByTestId('target-on').check();
  await page.getByRole('button', { name: '200KB', exact: true }).click();
  await waitDone(page);
  await expect(page.getByTestId('target-result')).toContainText('✓ 200KB 以下に収まりました');
  const size = await kb(page);
  expect(size).toBeLessThanOrEqual(200_000);
  expect(size).toBeGreaterThan(120_000); // 必要以上に画質を落としていない
  // 20KB は画質だけでは無理 → 縮小
  await page.locator('#target-kb').fill('20');
  await page.locator('#target-kb').press('Enter');
  await waitDone(page);
  await expect(page.getByTestId('target-result')).toContainText(/✓ 20KB 以下.*に縮小/);
  expect(await kb(page)).toBeLessThanOrEqual(20_000);
  // 縮小を許可しないと収まらない
  await page.getByText('画質を下げても収まらないときは縮小する').click();
  await waitDone(page);
  await expect(page.getByTestId('target-result')).toContainText('✗ 20KB に収まりませんでした');
  await expect(page.locator('.badge.bad')).toHaveText('目標超え');
});

test('リサイズ: 長辺・幅・％・幅と高さ（枠に収める／引き伸ばす）・拡大しない', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  await openTab(page, 'サイズ');
  await page.getByRole('radio', { name: '長辺', exact: true }).check();
  await page.getByRole('button', { name: '1280', exact: true }).click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('1280×853');
  await page.getByRole('radio', { name: '幅', exact: true }).check();
  await page.locator('#rs-width').fill('600');
  await page.locator('#rs-width').press('Enter');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('600×400');
  await page.getByRole('radio', { name: '％', exact: true }).check();
  await page.getByRole('button', { name: '25%' }).click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('600×400');
  await page.getByRole('radio', { name: '幅と高さ', exact: true }).check();
  await page.locator('#rs-bw').fill('500');
  await page.locator('#rs-bw').press('Enter');
  await page.locator('#rs-bh').fill('500');
  await page.locator('#rs-bh').press('Enter');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('500×333');
  await page.getByRole('radio', { name: /^引き伸ばす/ }).check();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('500×500');
  // 拡大しない（既定オン）
  await page.getByRole('radio', { name: '長辺', exact: true }).check();
  await page.getByLabel('長辺（長いほうの辺）').fill('5000');
  await page.getByLabel('長辺（長いほうの辺）').press('Enter');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('2400×1600');
  await page.getByText('元より大きくしない').click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('5000×3333');
});

test('印刷サイズ: 証明写真 縦 4×横 3cm・350dpi は 413×551px で、JPEG に dpi を書き込む', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  await page.getByLabel('用途から選ぶ（プリセット）').selectOption('id-3x4');
  await expect(page.getByTestId('preset-note')).toContainText('413×551px');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('413×551');
  await openTab(page, 'サイズ');
  await expect(page.getByTestId('print-px')).toContainText('413×551px');
  const { bytes } = await saveSelected(page);
  expect(getJpegDpi(bytes)).toBe(350);
  await page.getByLabel('解像度（dpi）').selectOption('300');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('354×472');
  expect(getJpegDpi((await saveSelected(page)).bytes)).toBe(300);
});

test('切り抜き・回転・反転: 比率で切り抜き、枠を動かし、向きが画像に反映される', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  // 左上に赤い印がある
  expect(isRed(await pixelAt(page, 0.02, 0.02))).toBe(true);
  await openTab(page, '切り抜き・回転');
  await page.getByLabel('切り抜く比率（幅:高さ）').selectOption('1:1');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('1600×1600');
  // 枠は中央 → 赤い印（左上）は切り取られる
  expect(isRed(await pixelAt(page, 0.02, 0.02))).toBe(false);
  // 枠を左端へ（キーボード）
  await expect(page.getByTestId('crop-box')).toBeVisible();
  await page.getByTestId('crop-box').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await waitDone(page);
  await page.getByRole('button', { name: '比較', exact: true }).first().click();
  await waitDone(page);
  expect(isRed(await pixelAt(page, 0.02, 0.02))).toBe(true);
  // ドラッグで右端へ
  await page.getByRole('button', { name: '切り抜き位置' }).click();
  const box = await page.getByTestId('crop-box').boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 400, box!.y + box!.height / 2, { steps: 5 });
  await page.mouse.up();
  await waitDone(page);
  expect(isRed(await pixelAt(page, 0.02, 0.02))).toBe(false);
  // 枠を小さく（50%）→ 800×800 を切り抜いて 800×800
  await page.getByRole('button', { name: '枠を中央に戻す' }).click();
  await page.getByLabel('枠の大きさ（選んでいる画像）').fill('50');
  await expect(page.getByTestId('crop-zoom-value')).toHaveText('50%');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('800×800');
  await expect(page.getByTestId('crop-info')).toContainText('800×800px');
  // 切り抜きなしで回転: 右に 90 度 → 赤い印は右上
  await page.getByLabel('切り抜く比率（幅:高さ）').selectOption('none');
  await page.getByRole('button', { name: '⟳ 右に回転' }).click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('1600×2400');
  expect(isRed(await pixelAt(page, 0.98, 0.02))).toBe(true);
  // 左右反転 → 左上に戻る
  await page.getByRole('button', { name: '⇆ 左右反転' }).click();
  await waitDone(page);
  expect(isRed(await pixelAt(page, 0.02, 0.02))).toBe(true);
  // 上下反転 → 左下
  await page.getByRole('button', { name: '⇅ 上下反転' }).click();
  await waitDone(page);
  expect(isRed(await pixelAt(page, 0.02, 0.98))).toBe(true);
  await page.getByRole('button', { name: '元に戻す' }).click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('2400×1600');
});

test('EXIF の向き（Orientation=6）は画像に反映して読み込む', async ({ page }) => {
  await upload(page, 'rotated-exif6.jpg');
  await expect(outDims(page)).toHaveText('400×600');
  // 時計回りに 90 度 → 元の左上の赤い印は右上
  expect(isRed(await pixelAt(page, 0.97, 0.03))).toBe(true);
});

test('形式変換: 透明な PNG → JPEG（背景色）・WebP・PNG。AVIF に非対応なら案内', async ({ page }) => {
  await upload(page, 'alpha.png');
  await openTab(page, '形式');
  await page.getByRole('radio', { name: /^JPEG（\.jpg）/ }).check();
  await waitDone(page);
  await expect(page.getByTestId('out-format')).toHaveText('JPEG');
  let p = await pixelAt(page, 0.1, 0.5);
  expect(p[0] > 240 && p[1] > 240 && p[2] > 240).toBe(true); // 透明だった左半分は白
  await page.getByRole('button', { name: '黒', exact: true }).click();
  await waitDone(page);
  p = await pixelAt(page, 0.1, 0.5);
  expect(p[0] < 15 && p[1] < 15 && p[2] < 15).toBe(true);
  let f = await saveSelected(page);
  expect(f.name).toBe('alpha.jpg');
  expect(sniff(f.bytes)).toBe('image/jpeg');
  // WebP は透明のまま
  await page.getByRole('radio', { name: /^WebP（\.webp）/ }).check();
  await waitDone(page);
  await expect(page.getByTestId('out-format')).toHaveText('WebP');
  expect((await pixelAt(page, 0.1, 0.5))[3]).toBe(0);
  f = await saveSelected(page);
  expect(f.name).toBe('alpha.webp');
  expect(sniff(f.bytes)).toBe('image/webp');
  // AVIF（この Chromium は書き出しに非対応）
  const avif = page.getByRole('radio', { name: /AVIF/ });
  if (await avif.isDisabled()) await expect(page.getByTestId('avif-note')).toBeVisible();
  // 写真の PNG → JPEG で大きく小さくなる
  await page.locator('#file-input').setInputFiles(FX('photo.png'));
  await waitDone(page, 2);
  await page.getByTestId('item').nth(1).getByRole('button', { name: /を選ぶ/ }).click();
  await page.getByRole('radio', { name: /^JPEG（\.jpg）/ }).check();
  await waitDone(page);
  expect(Number((await page.getByTestId('out-pct').textContent())!.replace(/[^\d.]/g, ''))).toBeGreaterThan(70);
});

test('「元の形式のまま」で PNG が大きくなるときは元のファイルを使う', async ({ page }) => {
  await upload(page, 'alpha.png');
  await expect(page.getByTestId('reused-note')).toBeVisible();
  const f = await saveSelected(page);
  expect(f.bytes).toEqual(new Uint8Array(readFileSync(FX('alpha.png'))));
});

test('HEIC（iPhone の写真）を JPEG に変換', async ({ page }) => {
  await page.goto('./heic-jpg/');
  await page.locator('#file-input').setInputFiles(FX('sample.heic'));
  await waitDone(page, 1);
  await expect(outDims(page)).toHaveText('640×480');
  await expect(page.getByTestId('out-format')).toHaveText('JPEG');
  await expect(page.getByTestId('item')).toContainText('HEIC');
  const f = await saveSelected(page);
  expect(f.name).toBe('sample.jpg');
  expect(sniff(f.bytes)).toBe('image/jpeg');
  expect(isRed(await pixelAt(page, 0.03, 0.03))).toBe(true);
});

test('EXIF: 位置情報ありを表示し、既定で削除・位置情報だけ削除・残すを選べる', async ({ page }) => {
  await upload(page, 'photo-gps.jpg');
  await expect(page.getByTestId('item').locator('.badge.warn')).toHaveText('位置情報あり');
  // 既定: すべて消す
  let f = await saveSelected(page);
  expect(extractExif(f.bytes)).toBeNull();
  await openTab(page, 'EXIF・名前');
  await expect(page.getByTestId('exif-box')).toContainText('緯度 35.65');
  await expect(page.getByTestId('exif-box')).toContainText('TestCam Model X');
  await expect(page.getByTestId('exif-after')).toContainText('EXIF なし');
  // 位置情報だけ消す
  await page.getByRole('radio', { name: /^位置情報だけ消す/ }).check();
  await waitDone(page);
  await expect(page.getByTestId('exif-after')).toContainText('位置情報を消して');
  f = await saveSelected(page);
  let ex = readExif(extractExif(f.bytes)!)!;
  expect(ex.hasGps).toBe(false);
  expect(ex.make).toBe('TestCam');
  expect(ex.date).toBe('2026:11:30 10:20:30');
  // 残す
  await page.getByRole('radio', { name: /^残す/ }).check();
  await waitDone(page);
  f = await saveSelected(page);
  ex = readExif(extractExif(f.bytes)!)!;
  expect(ex.hasGps).toBe(true);
  expect(ex.orientation).toBe(1);
});

test('ZIP: 複数枚をファイル名のルールで一括保存', async ({ page }) => {
  await upload(page, 'photo-gps.jpg', 'alpha.png', 'rotated-exif6.jpg');
  await openTab(page, 'EXIF・名前');
  await page.getByRole('button', { name: 'image_連番' }).click();
  await page.getByLabel('連番の桁数（0 でそろえない）').fill('2');
  await page.getByLabel('連番の桁数（0 でそろえない）').press('Enter');
  await expect(page.getByTestId('rename-preview')).toContainText('image_01.jpg');
  await openTab(page, 'サイズ');
  await page.getByRole('radio', { name: '長辺', exact: true }).check();
  await page.getByRole('button', { name: '640', exact: true }).click();
  await waitDone(page, 3);
  await expect(page.getByTestId('save-all')).toHaveText('まとめて ZIP で保存（3）');
  await expect(page.getByTestId('total-pct')).toHaveText(/^−/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-all').click()]);
  expect(dl.suggestedFilename()).toMatch(/^chijimi_\d{8}\.zip$/);
  const files = readZip(new Uint8Array(readFileSync((await dl.path())!)));
  expect(files.map((x) => x.name)).toEqual(['image_01.jpg', 'image_02.png', 'image_03.jpg']);
  expect(sniff(files[0].data)).toBe('image/jpeg');
  expect(sniff(files[1].data)).toBe('image/png');
  for (const x of files) if (sniff(x.data) === 'image/jpeg') expect(extractExif(x.data)).toBeNull();
  // Ctrl+S でも保存
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')]);
  expect(dl2.suggestedFilename()).toMatch(/\.zip$/);
  // 1 枚消す → すべて消す
  await page.getByRole('button', { name: 'alpha.png を一覧から消す' }).click();
  await expect(page.getByTestId('item')).toHaveCount(2);
  await page.getByRole('button', { name: 'すべて消す' }).click();
  await expect(page.getByTestId('item')).toHaveCount(0);
});

test('画像ではないファイルは読み込まない・貼り付けで追加できる', async ({ page }) => {
  await page.locator('#file-input').setInputFiles([FX('not-image.txt')]);
  await expect(page.locator('.toast')).toContainText('画像ではない');
  await expect(page.getByTestId('item')).toHaveCount(0);
  // 貼り付け（クリップボードの画像）
  await page.evaluate(async () => {
    const c = new OffscreenCanvas(300, 200);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#3a6';
    ctx.fillRect(0, 0, 300, 200);
    const blob = await c.convertToBlob({ type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt }));
  });
  await waitDone(page, 1);
  await expect(page.getByTestId('item')).toContainText('貼り付け画像');
  await expect(outDims(page)).toHaveText('300×200');
});

test('ドラッグ＆ドロップで追加できる', async ({ page }) => {
  const b64 = readFileSync(FX('rotated-exif6.jpg')).toString('base64');
  const dt = await page.evaluateHandle(async (b64) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const d = new DataTransfer();
    d.items.add(new File([bin], 'dropped.jpg', { type: 'image/jpeg' }));
    return d;
  }, b64);
  await page.dispatchEvent('[data-testid=dropzone]', 'dragenter', { dataTransfer: dt });
  await expect(page.locator('.drop-overlay')).toBeVisible();
  await page.dispatchEvent('[data-testid=dropzone]', 'drop', { dataTransfer: dt });
  await waitDone(page, 1);
  await expect(page.getByTestId('item')).toContainText('dropped.jpg');
  await expect(page.locator('.drop-overlay')).toHaveCount(0);
});

test('設定は保存され、名前を付けた設定を呼び出せる', async ({ page }) => {
  await upload(page, 'rotated-exif6.jpg');
  await page.getByRole('button', { name: 'きれい 85' }).click();
  await openTab(page, 'EXIF・名前');
  await page.getByPlaceholder('例: ブログ用').fill('高画質');
  await page.getByRole('button', { name: '名前を付けて保存' }).click();
  await expect(page.getByTestId('saved-list')).toContainText('高画質');
  await page.reload();
  await expect(page.getByTestId('quality-value')).toHaveCount(0); // 「EXIF・名前」タブが開いている
  await expect(page.getByRole('tab', { name: 'EXIF・名前' })).toHaveAttribute('aria-selected', 'true');
  await openTab(page, '圧縮');
  await expect(page.getByTestId('quality-value')).toHaveText('85');
  await page.getByRole('button', { name: '小さく 60' }).click();
  await openTab(page, 'EXIF・名前');
  await page.getByRole('button', { name: '使う' }).click();
  await openTab(page, '圧縮');
  await expect(page.getByTestId('quality-value')).toHaveText('85');
});

test('Web Worker が使えない環境ではメインスレッドで処理する（?engine=main）', async ({ page }) => {
  await page.goto('./?engine=main');
  await upload(page, 'photo-gps.jpg', 'sample.heic');
  await expect(page.getByTestId('engine-note')).toContainText('このページの中');
  await expect(outDims(page)).toHaveText('2400×1600');
  await page.getByTestId('item').nth(1).getByRole('button', { name: /を選ぶ/ }).click();
  await waitDone(page);
  await expect(outDims(page)).toHaveText('640×480');
});

test('キーボード操作: ? で一覧、R で回転、J/K で選択、Delete で削除、T でテーマ、タブは矢印キー', async ({ page }) => {
  await upload(page, 'photo-gps.jpg', 'rotated-exif6.jpg');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'photo-gps.jpg を選ぶ' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('r');
  await waitDone(page);
  await expect(outDims(page)).toHaveText('1600×2400');
  await page.keyboard.press('j');
  await expect(page.getByRole('button', { name: 'rotated-exif6.jpg を選ぶ' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('k');
  await expect(page.getByRole('button', { name: 'photo-gps.jpg を選ぶ' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('item')).toHaveCount(1);
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('tab', { name: '圧縮' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'サイズ' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'サイズ' })).toBeFocused();
});

test('テーマ（ダークモード）の切り替えは保存される', async ({ page }) => {
  await page.getByLabel('表示の色（ダークモード）').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(17, 20, 27)');
});
