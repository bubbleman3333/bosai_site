// 実際の Electron アプリを起動して操作する。xvfb などのディスプレイが要る。
// 一時フォルダを「見張るフォルダ」「整理先」にして、画像を置くと整理されることを確かめる。
// OCR: 言語データ（@tesseract.js-data/jpn, eng の npm パッケージ）があれば、それをアプリのキャッシュに
// 置いて本物の tesseract.js で読む（ネットワークは使わない）。無ければ OCR をモックに差し替える。
const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const FIX = path.join(__dirname, 'fixtures');
let app, page, root, userData, watchDir, outputDir;

function langData(lang) {
  try {
    const dir = path.dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`));
    return zlib.gunzipSync(fs.readFileSync(path.join(dir, '4.0.0_best_int', `${lang}.traineddata.gz`)));
  } catch {
    return null;
  }
}
const REAL_OCR = !!(langData('jpn') && langData('eng'));

async function launch({ mock = !REAL_OCR } = {}) {
  const env = { ...process.env, SHOTDANA_USER_DATA: userData, SHOTDANA_WATCH_DIR: watchDir, SHOTDANA_OUTPUT_DIR: outputDir, SHOTDANA_SHOW_ON_START: '1' };
  if (mock) {
    const mockFile = path.join(root, 'ocr-mock.json');
    const sha = (f) => require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(FIX, f))).digest('hex');
    fs.writeFileSync(mockFile, JSON.stringify({
      [sha('invoice.png')]: '14:05\n請 求 書 の 件\nお世話になっております。12月分の請求書をお送りします。',
      [sha('error.png')]: 'Error: Cannot find module\nat Object.<anonymous> (index.js:3:1)',
    }));
    env.SHOTDANA_OCR_MOCK = mockFile;
  } else {
    delete env.SHOTDANA_OCR_MOCK;
    const cache = path.join(userData, 'tessdata');
    fs.mkdirSync(cache, { recursive: true });
    for (const l of ['jpn', 'eng']) fs.writeFileSync(path.join(cache, `${l}.traineddata`), langData(l));
  }
  app = await electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], env });
  page = await app.firstWindow();
  await page.waitForSelector('#search');
}

// 書き込み途中のファイルを拾わないよう、一時名で書いてから名前を変える（OS のスクショ保存と同じ）
function drop(fixture, name) {
  const tmp = path.join(watchDir, `.${name}.tmp`);
  fs.copyFileSync(path.join(FIX, fixture), tmp);
  fs.renameSync(tmp, path.join(watchDir, name));
}

test.beforeEach(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'shotdana-e2e-'));
  userData = path.join(root, 'userdata');
  watchDir = path.join(root, 'Desktop');
  outputDir = path.join(root, 'Shotdana');
  fs.mkdirSync(watchDir, { recursive: true });
});

test.afterEach(async () => {
  await app?.close();
  app = null;
  fs.rmSync(root, { recursive: true, force: true });
});

test(`画像を置くと OCR して名前を付け、年/月へ整理される。検索・コピー・undo（OCR: ${REAL_OCR ? '本物' : 'モック'}）`, async () => {
  await launch();
  await expect(page.locator('#shelf-empty')).toBeVisible();
  await expect(page.locator('#status-watch')).toContainText('見張り中');

  drop('invoice.png', 'スクリーンショット 2026-12-01 14.05.33.png');
  const expected = path.join(outputDir, '2026', '12', '2026-12-01_1405_請求書の件.png');
  await expect(page.locator('.shot')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.shot .name')).toHaveText('2026-12-01_1405_請求書の件.png');
  await expect(page.locator('#toast')).toContainText('に整理しました');
  expect(fs.existsSync(expected)).toBe(true);
  expect(fs.existsSync(path.join(watchDir, 'スクリーンショット 2026-12-01 14.05.33.png'))).toBe(false);
  await expect(page.locator('#status-quota')).toHaveText('今日 1 / 20 枚');
  // サムネイルが表示される
  await expect.poll(() => page.locator('.shot img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);

  drop('error.png', 'Screenshot 2026-12-02 at 9.30.00 AM.png');
  await expect(page.locator('.shot')).toHaveCount(2, { timeout: 20_000 });
  expect(fs.existsSync(path.join(outputDir, '2026', '12', '2026-12-02_0930_Error Cannot find.png'))).toBe(true);
  // スクショらしくない名前の画像は（既定では）触らない
  drop('error.png', '旅行の写真.png');

  // 画像の中の文字で検索
  await page.fill('#search', 'お世話 請求');
  await expect(page.locator('.shot')).toHaveCount(1);
  await expect(page.locator('.shot .name')).toContainText('請求書の件');
  await expect(page.locator('.shot .excerpt mark').first()).toBeVisible();
  await page.fill('#search', 'module');
  await expect(page.locator('.shot')).toHaveCount(1);
  await expect(page.locator('.shot .name')).toContainText('Error');
  await page.fill('#search', '存在しない言葉');
  await expect(page.locator('#no-results')).toBeVisible();
  await page.fill('#search', '');
  await expect(page.locator('.shot')).toHaveCount(2);

  // 画像をクリップボードへ
  await page.locator('.shot', { hasText: '請求書の件' }).locator('[data-act=copy]').click();
  await expect(page.locator('#toast')).toContainText('画像をコピーしました');
  expect(await app.evaluate(({ clipboard }) => clipboard.readImage().getSize().width)).toBe(520);

  // 元に戻す: 元の場所・元の名前に戻り、再び整理されない
  await page.locator('.shot', { hasText: '請求書の件' }).locator('[data-act=undo]').click();
  await expect(page.locator('.shot')).toHaveCount(1);
  expect(fs.existsSync(path.join(watchDir, 'スクリーンショット 2026-12-01 14.05.33.png'))).toBe(true);
  expect(fs.existsSync(expected)).toBe(false);
  await page.click('#undo-last');
  await expect(page.locator('#shelf-empty')).toBeVisible();
  expect(fs.existsSync(path.join(watchDir, 'Screenshot 2026-12-02 at 9.30.00 AM.png'))).toBe(true);
  expect(fs.existsSync(path.join(outputDir, '2026'))).toBe(false);
  await page.waitForTimeout(2500);
  await expect(page.locator('.shot')).toHaveCount(0);
  expect(fs.readdirSync(watchDir).sort()).toEqual(['Screenshot 2026-12-02 at 9.30.00 AM.png', 'スクリーンショット 2026-12-01 14.05.33.png', '旅行の写真.png'].sort());
});

test('名前の規則を変えると次の整理から使われる。一覧は再起動後も残る', async () => {
  await launch({ mock: true });
  await page.click('#tab-settings');
  await page.fill('#name-rule', '{文字}_{年}{月}{日}');
  await page.fill('#folder-rule', '{年}年');
  await expect(page.locator('#rule-preview')).toContainText(/^\d{4}年\/請求書の件_\d{8}\.png$/);
  await page.click('#rule-form button[type=submit]');
  await expect(page.locator('#rule-saved')).toContainText('保存しました');
  await page.click('#tab-shelf');
  drop('invoice.png', 'Screenshot from 2026-11-30 08-00-00.png');
  await expect(page.locator('.shot .name')).toHaveText('請求書の件_20261130.png', { timeout: 10_000 });
  expect(fs.existsSync(path.join(outputDir, '2026年', '請求書の件_20261130.png'))).toBe(true);

  await app.close();
  await launch({ mock: true });
  await expect(page.locator('.shot')).toHaveCount(1);
  await page.click('#tab-settings');
  await expect(page.locator('#name-rule')).toHaveValue('{文字}_{年}{月}{日}');
});

test('無料版は 1 日 20 枚まで。「今ある画像も整理」と上限のお知らせ', async () => {
  for (let i = 0; i < 22; i++) fs.copyFileSync(path.join(FIX, 'invoice.png'), path.join(watchDir, `Screenshot 2026-12-01 at 10.${String(i).padStart(2, '0')}.00 AM.png`));
  await launch({ mock: true });
  // 起動前からあった画像は、自動では動かさない
  await page.waitForTimeout(1500);
  await expect(page.locator('#shelf-empty')).toBeVisible();
  await page.click('#organize-existing-empty');
  await expect(page.locator('#toast')).toContainText('20 枚を整理しました（上限のため 2 枚はそのまま）', { timeout: 20_000 });
  await expect(page.locator('.shot')).toHaveCount(20);
  await expect(page.locator('#status-quota')).toHaveText('今日 20 / 20 枚');
  await expect(page.locator('#quota-banner')).toContainText('上限（20 枚）に達しました');
  expect(fs.readdirSync(watchDir).length).toBe(2);
  // 設定画面: Pro は準備中、お問い合わせ
  await page.click('#tab-settings');
  await expect(page.locator('.plan.pro')).toContainText('準備中');
  await expect(page.locator('#contact')).toBeVisible();
});

test('画面のスクリーンショット', async () => {
  await launch({ mock: true });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1100, 740));
  const samples = [
    ['invoice.png', 'スクリーンショット 2026-12-01 14.05.33.png'],
    ['error.png', 'スクリーンショット 2026-12-01 10.12.08.png'],
    ['invoice.png', 'スクリーンショット 2026-11-28 17.40.10.png'],
    ['error.png', 'スクリーンショット 2026-11-20 09.03.55.png'],
    ['invoice.png', 'スクリーンショット 2026-11-12 13.30.00.png'],
  ];
  for (const [f, n] of samples) drop(f, n);
  await expect(page.locator('.shot')).toHaveCount(5, { timeout: 15_000 });
  const noToast = () => page.evaluate(() => document.querySelector('#toast').classList.remove('show'));
  await page.waitForTimeout(400);
  await noToast();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/screenshot-shelf.png' });
  await page.fill('#search', '請求書');
  await expect(page.locator('.shot')).toHaveCount(3);
  await page.screenshot({ path: 'docs/screenshot-search.png' });
  await page.fill('#search', '');
  await page.click('#tab-settings');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/screenshot-settings.png' });
});
