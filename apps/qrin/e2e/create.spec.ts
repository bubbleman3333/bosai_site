import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { readDpi } from '../src/lib/png.ts';
import { clickDownload, decodePng, decodeRgb, decodeSvg, expectVerifyOk, openSection, pdfInfo, pickKind, pngSize } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('URL: 入力→プレビュー→読み取り OK→PNG を保存してデコードすると中身が一致', async ({ page }) => {
  await expect(page.getByTestId('preview')).toBeHidden();
  await page.getByLabel('URL', { exact: true }).fill('example.com/menu?table=3');
  await expectVerifyOk(page);
  await expect(page.getByTestId('qr-info')).toContainText('誤り訂正 M');
  await page.getByText('QR コードに入る文字を見る').click();
  await expect(page.getByTestId('payload')).toHaveText('https://example.com/menu?table=3');
  const { bytes, filename } = await clickDownload(page, 'PNG を保存');
  expect(filename).toMatch(/^qrin-url-\d{8}-\d{4}\.png$/);
  expect(pngSize(bytes)).toEqual({ width: 1024, height: 1024 });
  expect(decodePng(bytes)).toBe('https://example.com/menu?table=3');
  // 保存すると履歴に残る
  await expect(page.getByRole('tab', { name: /履歴/ })).toContainText('1');
});

test('URL の形式エラー・http の注意', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('exa mple.com');
  await expect(page.getByText('URL に空白が含まれています。')).toBeVisible();
  await page.getByLabel('URL', { exact: true }).fill('http://example.com');
  await expect(page.getByText(/http:\/\/ のページは/)).toBeVisible();
});

test('Wi-Fi: 記号を含む SSID・パスワードがエスケープされ、読み取ると元に戻る', async ({ page }) => {
  await pickKind(page, 'Wi-Fi');
  await page.getByLabel(/ネットワーク名/).fill('Cafe;Guest');
  await page.getByLabel('パスワード').fill('p@ss:w,rd"\\');
  await page.getByLabel(/非表示のネットワーク/).check();
  await expectVerifyOk(page);
  const expected = 'WIFI:T:WPA;S:Cafe\\;Guest;P:p@ss\\:w\\,rd\\"\\\\;H:true;;';
  await page.getByText('QR コードに入る文字を見る').click();
  await expect(page.getByTestId('payload')).toHaveText(expected);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  expect(decodePng(bytes)).toBe(expected);
  // パスワードなし
  await page.getByLabel('暗号化方式').selectOption('nopass');
  await expect(page.getByLabel('パスワード')).toHaveCount(0);
  await expect(page.getByTestId('payload')).toHaveText('WIFI:T:nopass;S:Cafe\\;Guest;H:true;;');
});

test('連絡先: 日本語の氏名・ふりがなの vCard、MECARD に切り替えると小さくなる', async ({ page }) => {
  await pickKind(page, '連絡先');
  await page.getByLabel('姓', { exact: true }).fill('山田');
  await page.getByLabel('名', { exact: true }).fill('太郎');
  await page.getByLabel('せい（ふりがな）').fill('やまだ');
  await page.getByLabel('めい（ふりがな）').fill('たろう');
  await page.getByLabel('会社・団体名').fill('株式会社サンプル');
  await page.getByLabel('携帯電話').fill('090-1234-5678');
  await page.getByLabel('メールアドレス').fill('taro@example.com');
  await page.getByLabel('住所').fill('東京都千代田区千代田1-1');
  await expectVerifyOk(page);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  const text = decodePng(bytes)!;
  expect(text).toContain('BEGIN:VCARD');
  expect(text).toContain('FN:山田 太郎');
  expect(text).toContain('X-PHONETIC-LAST-NAME:やまだ');
  expect(text).toContain('TEL;TYPE=CELL:09012345678');
  const v1 = Number(/バージョン (\d+)/.exec((await page.getByTestId('qr-info').textContent())!)![1]);
  await page.getByText('MECARD（小さい）').click();
  await expectVerifyOk(page);
  await page.getByText('QR コードに入る文字を見る').click();
  await expect(page.getByTestId('payload')).toContainText('MECARD:N:山田,太郎;SOUND:やまだ,たろう;');
  await expect.poll(async () => Number(/バージョン (\d+)/.exec((await page.getByTestId('qr-info').textContent())!)![1])).toBeLessThan(v1);
});

test('メール・電話・SMS・地図・予定・SNS の文字列', async ({ page }) => {
  const payload = page.getByTestId('payload');
  const show = async () => {
    if (!(await payload.isVisible())) await page.getByText('QR コードに入る文字を見る').click();
  };
  await pickKind(page, 'メール');
  await page.getByLabel(/宛先/).fill('info@example.com');
  await page.getByLabel('件名').fill('予約');
  await show();
  await expect(payload).toHaveText(`mailto:info@example.com?subject=${encodeURIComponent('予約')}`);

  await pickKind(page, '電話');
  await page.getByLabel(/電話番号/).fill('03-1234-5678');
  await show();
  await expect(payload).toHaveText('tel:0312345678');

  await pickKind(page, 'SMS');
  await page.getByLabel(/送信先の電話番号/).fill('090-0000-1111');
  await page.getByLabel('メッセージ').fill('着きました');
  await show();
  await expect(payload).toHaveText('SMSTO:09000001111:着きました');

  await pickKind(page, '地図');
  await page.getByText('緯度経度で').click();
  await page.getByLabel('緯度', { exact: true }).fill('35.68123, 139.76712');
  await show();
  await expect(payload).toHaveText('https://www.google.com/maps/search/?api=1&query=35.68123%2C139.76712');
  await page.getByLabel('形式').selectOption('geo');
  await expect(payload).toHaveText('geo:35.68123,139.76712');

  await pickKind(page, '予定');
  await page.getByLabel(/予定の名前/).fill('説明会');
  await page.getByLabel(/開始/).fill('2026-12-10T14:00');
  await page.getByLabel('終了').fill('2026-12-10T15:30');
  await page.getByLabel('場所').fill('本社 3F');
  await show();
  await expect(payload).toHaveText('BEGIN:VEVENT\nSUMMARY:説明会\nDTSTART:20261210T140000\nDTEND:20261210T153000\nLOCATION:本社 3F\nEND:VEVENT');
  await page.getByLabel('終日').check();
  await expect(payload).toContainText('DTSTART;VALUE=DATE:20261210');
  await expect(payload).toContainText('DTEND;VALUE=DATE:20261211');

  await pickKind(page, 'SNS');
  await page.getByLabel('サービス').selectOption('instagram');
  await page.getByLabel('ID・ユーザー名').fill('@qrin_jp');
  await show();
  await expect(payload).toHaveText('https://www.instagram.com/qrin_jp/');
  await expectVerifyOk(page);
});

test('ロゴ（内蔵アイコン）: 誤り訂正を自動で上げ、大きめでも読み取れる', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/shop');
  const sec = await openSection(page, 'ロゴ・アイコン');
  await sec.getByText('Wi-Fiのアイコン').click({ force: true });
  await expect(page.getByTestId('qr-info')).toContainText('自動で上げました');
  await page.getByLabel(/ロゴの大きさ/).fill('30');
  await expect(page.getByTestId('qr-info')).toContainText('誤り訂正 H');
  await expectVerifyOk(page);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  expect(decodePng(bytes)).toBe('https://example.com/shop');
});

test('ロゴ（画像のアップロード）入りでも読める・SVG にも埋め込まれる', async ({ page }) => {
  // 赤い丸のロゴ画像を作る
  const png = new PNG({ width: 120, height: 120 });
  for (let y = 0; y < 120; y++)
    for (let x = 0; x < 120; x++) {
      const i = (y * 120 + x) * 4;
      const inside = (x - 60) ** 2 + (y - 60) ** 2 < 55 ** 2;
      png.data[i] = inside ? 220 : 0;
      png.data[i + 1] = inside ? 30 : 0;
      png.data[i + 2] = inside ? 30 : 0;
      png.data[i + 3] = inside ? 255 : 0;
    }
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/logo');
  await openSection(page, 'ロゴ・アイコン');
  await page.getByTestId('logo-file').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG.sync.write(png) });
  await expect(page.getByText('読み込んだ画像').first()).toBeAttached();
  await expectVerifyOk(page);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  expect(decodePng(bytes)).toBe('https://example.com/logo');
  // ロゴの位置が赤い
  const img = PNG.sync.read(bytes);
  const c = (img.height / 2) * img.width * 4 + (img.width / 2) * 4;
  expect(img.data[c]).toBeGreaterThan(180);
  expect(img.data[c + 1]).toBeLessThan(80);
  const svg = (await clickDownload(page, 'SVG を保存')).bytes.toString('utf8');
  expect(svg).toContain('<image');
  expect(svg).toContain('data:image/png;base64,');
  expect(await decodeSvg(page, svg)).toBe('https://example.com/logo');
});

test('デザイン（色・ドット・角・枠とラベル）を変えても読める。PNG と SVG の両方', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/design');
  await page.getByLabel('前景（ドット）（16 進数）').fill('#1b2a4a');
  await expect(page.locator('.swatch.on')).toHaveCount(1);
  const shape = await openSection(page, '形');
  await shape.getByRole('group', { name: 'ドットの形' }).getByText('丸', { exact: true }).click();
  await shape.getByRole('group', { name: '角の外枠' }).getByText('葉っぱ').click();
  await shape.getByRole('group', { name: '角の中心' }).getByText('丸', { exact: true }).click();
  const frame = await openSection(page, '枠とラベル');
  await frame.getByText('帯つきの枠').click();
  await frame.getByRole('button', { name: 'スマホで読み取ってください' }).click();
  await expect(page.getByLabel('下に入れる文字（ラベル）')).toHaveValue('スマホで読み取ってください');
  await expectVerifyOk(page);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  const size = pngSize(bytes);
  expect(size.height).toBeGreaterThan(size.width); // ラベルの分だけ縦長
  expect(decodePng(bytes)).toBe('https://example.com/design');
  const svg = (await clickDownload(page, 'SVG を保存')).bytes.toString('utf8');
  expect(svg).toContain('スマホで読み取ってください');
  expect(svg).toContain('fill="#1b2a4a"');
  expect(await decodeSvg(page, svg)).toBe('https://example.com/design');
  // 線のドット・ひし形
  await openSection(page, '形');
  for (const dot of ['縦線', '横線', 'ひし形', '角丸']) {
    await shape.getByRole('group', { name: 'ドットの形' }).getByText(dot, { exact: true }).click();
    await expectVerifyOk(page);
  }
});

test('コントラスト不足・白黒反転・余白なしの警告', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com');
  await page.getByLabel('前景（ドット）（16 進数）').fill('#dddddd');
  await expect(page.getByTestId('contrast')).toContainText('低すぎます');
  await expect(page.getByTestId('warnings')).toContainText('コントラストが低すぎます');
  await expect(page.locator('summary', { hasText: '色' })).toContainText('コントラスト不足');
  await page.getByRole('button', { name: '前景と背景を入れ替える' }).click();
  await expect(page.getByTestId('warnings')).toContainText('白黒反転');
  await page.getByLabel('前景（ドット）（16 進数）').fill('#111111');
  await page.getByLabel('背景（16 進数）').fill('#ffffff');
  await expect(page.getByTestId('contrast')).toContainText('十分');
  await expect(page.getByTestId('warnings')).toHaveCount(0);
  await openSection(page, '余白・誤り訂正');
  await page.getByLabel(/余白（クワイエットゾーン）/).fill('0');
  await expect(page.getByTestId('warnings')).toContainText('余白');
});

test('読み取れないデザインは警告する（ロゴで隠しすぎ・誤り訂正 L）', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/' + 'x'.repeat(60));
  await openSection(page, '余白・誤り訂正');
  await page.getByLabel('誤り訂正レベル').selectOption('L');
  await expectVerifyOk(page);
  // 前景をほぼ背景と同じ色にすると読み取れない
  await openSection(page, '色');
  await page.getByLabel('前景（ドット）（16 進数）').fill('#fdfdfd');
  await expect(page.getByTestId('verify')).toHaveAttribute('data-status', 'ng', { timeout: 10_000 });
  await expect(page.getByTestId('verify')).toContainText('読み取れませんでした');
});

test('印刷サイズ（cm・dpi）で PNG を保存すると解像度が記録される', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/print');
  await expectVerifyOk(page);
  await page.getByLabel('画像の大きさ').selectOption('print');
  await page.getByLabel('一辺の長さ（cm）').fill('3');
  await page.getByLabel('解像度').selectOption('350');
  await expect(page.getByText('413 px で保存')).toBeVisible();
  const { bytes } = await clickDownload(page, 'PNG を保存');
  expect(pngSize(bytes).width).toBe(413);
  expect(readDpi(bytes)).toBe(350);
  expect(decodePng(bytes)).toBe('https://example.com/print');
  await page.getByLabel('画像の大きさ').selectOption('256');
  expect(pngSize((await clickDownload(page, 'PNG を保存')).bytes)).toEqual({ width: 256, height: 256 });
});

test('PDF: A4 に 12 枚並べ、中の画像をデコードすると一致', async ({ page }) => {
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/pdf');
  const frame = await openSection(page, '枠とラベル');
  await frame.getByRole('button', { name: 'メニューはこちら' }).click();
  await expectVerifyOk(page);
  await page.getByText('A4 の PDF にまとめて印刷').click();
  await page.getByLabel('1 ページの並べ方').selectOption('12');
  await page.getByLabel('ページ数').selectOption('2');
  const { bytes, filename } = await clickDownload(page, /PDF を保存（24 枚）/);
  expect(filename).toMatch(/\.pdf$/);
  expect(bytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
  const info = pdfInfo(bytes);
  expect(info.pages).toBe(2);
  expect(info.draws).toBe(24);
  expect(info.images).toHaveLength(1); // 同じ画像を共有
  expect(info.text).toContain('[3 3] 0 d');
  expect(decodeRgb(info.images[0])).toBe('https://example.com/pdf');
});

test('画像をクリップボードにコピー・中身の文字をコピー', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/copy');
  await expectVerifyOk(page);
  await page.getByRole('button', { name: '画像をコピー' }).click();
  await expect(page.getByRole('status').filter({ hasText: '画像をコピーしました' })).toBeVisible();
  const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((i) => i.types));
  expect(types).toContain('image/png');
  const b64 = await page.evaluate(async () => {
    const item = (await navigator.clipboard.read())[0];
    const buf = new Uint8Array(await (await item.getType('image/png')).arrayBuffer());
    let s = '';
    for (const b of buf) s += String.fromCharCode(b);
    return btoa(s);
  });
  expect(decodePng(Buffer.from(b64, 'base64'))).toBe('https://example.com/copy');
  await page.getByRole('button', { name: '中身の文字をコピー' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://example.com/copy');
});

test('長すぎる内容はエラーを表示', async ({ page }) => {
  await pickKind(page, 'テキスト');
  await page.getByLabel('テキスト', { exact: true }).fill('あ'.repeat(1000));
  await expect(page.getByRole('alert')).toContainText('長すぎて QR コードに入りません');
  await expect(page.getByRole('button', { name: 'PNG を保存' })).toBeDisabled();
});
