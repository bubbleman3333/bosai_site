// 実際の Electron アプリを起動して操作する。xvfb などのディスプレイが要る。
// 一時フォルダを「見張るフォルダ」「整理先」にして、画像を置くと整理されることを確かめる。
// OCR: 言語データ（@tesseract.js-data/jpn, eng の npm パッケージ）があれば、それをアプリのキャッシュに
// 置いて本物の tesseract.js で読む（ネットワークは使わない）。無ければ OCR をモックに差し替える。
const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const FIX = path.join(__dirname, 'fixtures');
const MOCK_TEXT = {
  'invoice.png': '14:05\n請 求 書 の 件\nお世話になっております。12月分の請求書をお送りします。',
  'error.png': 'Error: Cannot find module\nat Object.<anonymous> (index.js:3:1)',
  'chat.png': '山田さん\n明日の打ち合わせ、10時からで大丈夫です\n午後3:15 既読',
  'meeting.png': '定例ミーティング\n12月3日 14:00〜15:00 第2会議室',
  'code.png': 'function total(items) {\n  return items.reduce((a, b) => a + b, 0);\n}',
};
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

async function launch({ mock = true, guide = false, ocrDelay, env: extra = {} } = {}) {
  // 通知は OS の仕組み（Linux は D-Bus）次第なので、テストでは出さない
  const env = { ...process.env, SHOTDANA_USER_DATA: userData, SHOTDANA_WATCH_DIR: watchDir, SHOTDANA_OUTPUT_DIR: outputDir, SHOTDANA_SHOW_ON_START: '1', SHOTDANA_NO_NOTIFY: '1' };
  // 新しい版の確認で外に出ない（確かめるテストだけローカルに向ける）。ブラウザ・メールも実際には開かない
  Object.assign(env, { SHOTDANA_RELEASES_URL: 'off', SHOTDANA_NO_OPEN: '1' }, extra);
  if (ocrDelay) env.SHOTDANA_OCR_DELAY = String(ocrDelay);
  if (!guide) env.SHOTDANA_SKIP_GUIDE = '1';
  else delete env.SHOTDANA_SKIP_GUIDE;
  if (mock || !REAL_OCR) {
    const mockFile = path.join(root, 'ocr-mock.json');
    const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(FIX, f))).digest('hex');
    fs.writeFileSync(mockFile, JSON.stringify(Object.fromEntries(Object.entries(MOCK_TEXT).map(([f, t]) => [sha(f), t]))));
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

const shots = () => page.locator('#shelf .shot');
const shot = (text) => page.locator('#shelf .shot', { hasText: text });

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

test(`画像を置くと OCR して名前とタグを付け、年/月へ整理。検索・詳細・コピー・undo（OCR: ${REAL_OCR ? '本物' : 'モック'}）`, async () => {
  await launch({ mock: false });
  await expect(page.locator('#shelf-empty')).toBeVisible();
  await expect(page.locator('#status-watch')).toContainText('見張り中');

  drop('invoice.png', 'スクリーンショット 2026-12-01 14.05.33.png');
  const expected = path.join(outputDir, '2026', '12', '2026-12-01_1405_請求書の件.png');
  await expect(shots()).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('.shot .name')).toHaveText('2026-12-01_1405_請求書の件.png');
  await expect(page.locator('.shot .tags')).toContainText('請求書');
  await expect(page.locator('#toast')).toContainText('に整理しました');
  expect(fs.existsSync(expected)).toBe(true);
  expect(fs.existsSync(path.join(watchDir, 'スクリーンショット 2026-12-01 14.05.33.png'))).toBe(false);
  await expect(page.locator('#status-quota')).toHaveText('今日 1 / 20 枚');
  await expect.poll(() => page.locator('.shot img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);

  drop('error.png', 'Screenshot 2026-12-02 at 9.30.00 AM.png');
  await expect(shots()).toHaveCount(2, { timeout: 20_000 });
  expect(fs.existsSync(path.join(outputDir, '2026', '12', '2026-12-02_0930_Error Cannot find.png'))).toBe(true);
  await expect(shot('Error').locator('.tags')).toContainText('エラー');
  // スクショらしくない名前の画像は（既定では）触らない
  drop('error.png', '旅行の写真.png');

  // 画像の中の文字で検索（ハイライト付き）
  await page.fill('#search', 'お世話 請求');
  await expect(shots()).toHaveCount(1);
  await expect(page.locator('.shot .excerpt mark').first()).toBeVisible();
  await page.fill('#search', 'module');
  await expect(shots()).toHaveCount(1);
  await expect(page.locator('.shot .name')).toContainText('Error');
  await page.fill('#search', '存在しない言葉');
  await expect(page.locator('#no-results')).toBeVisible();
  await page.fill('#search', '');
  await expect(shots()).toHaveCount(2);

  // クリックで詳細。読み取った文字が見え、画像をクリップボードへコピーできる
  await shot('請求書の件').click();
  await expect(page.locator('#detail')).toBeVisible();
  await expect(page.locator('#d-text')).toHaveValue(/請求書/);
  await page.click('#d-copy');
  await expect(page.locator('#toast')).toContainText('画像をコピーしました');
  expect(await app.evaluate(({ clipboard }) => clipboard.readImage().getSize().width)).toBe(520);
  await page.click('#d-copytext');
  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toContain('請求書の件');

  // 元に戻す: 元の場所・元の名前に戻り、再び整理されない
  await page.click('#d-undo');
  await expect(shots()).toHaveCount(1);
  expect(fs.existsSync(path.join(watchDir, 'スクリーンショット 2026-12-01 14.05.33.png'))).toBe(true);
  expect(fs.existsSync(expected)).toBe(false);
  await page.click('#undo-last');
  await expect(page.locator('#shelf-empty')).toBeVisible();
  expect(fs.existsSync(path.join(watchDir, 'Screenshot 2026-12-02 at 9.30.00 AM.png'))).toBe(true);
  expect(fs.existsSync(path.join(outputDir, '2026'))).toBe(false);
  await page.waitForTimeout(2500);
  await expect(shots()).toHaveCount(0);
  expect(fs.readdirSync(watchDir).sort()).toEqual(['Screenshot 2026-12-02 at 9.30.00 AM.png', 'スクリーンショット 2026-12-01 14.05.33.png', '旅行の写真.png'].sort());
});

test('絞り込み（タグ・期間・フォルダ・お気に入り）とキーボード操作、重複の検出', async () => {
  await launch();
  drop('invoice.png', 'スクリーンショット 2026-11-28 10.00.00.png');
  drop('error.png', 'スクリーンショット 2026-12-01 09.00.00.png');
  drop('chat.png', 'スクリーンショット 2026-12-01 15.15.00.png');
  drop('code.png', 'スクリーンショット 2026-12-01 16.00.00.png');
  await expect(shots()).toHaveCount(4, { timeout: 10_000 });
  drop('error.png', 'スクリーンショット 2026-12-01 09.00.05.png'); // 同じ画像をもう一度
  await expect(shots()).toHaveCount(5, { timeout: 10_000 });
  await expect(page.locator('#toast')).toContainText('（重複）');

  // タグで絞り込み（複数は AND）
  await page.locator('#tag-list .chip', { hasText: 'エラー' }).click();
  await expect(shots()).toHaveCount(2);
  await expect(page.locator('#filter-summary')).toContainText('タグ: エラー');
  await page.locator('#tag-list .chip', { hasText: 'エラー' }).click();
  await page.locator('#tag-list .chip', { hasText: '会話' }).click();
  await expect(shots()).toHaveCount(1);
  await expect(shots().first()).toContainText('山田さん');
  await page.locator('#tag-list .chip', { hasText: '会話' }).click();
  // 重複
  await page.click('[data-lib=duplicates]');
  await expect(shots()).toHaveCount(1);
  await expect(shots().first().locator('.tag.dup')).toHaveText('重複');
  await page.click('[data-lib=all]');
  // 期間とフォルダ
  await page.fill('#date-from', '2026-11-01');
  await page.fill('#date-to', '2026-11-30');
  await page.locator('#date-to').dispatchEvent('change');
  await page.locator('#date-from').dispatchEvent('change');
  await expect(shots()).toHaveCount(1);
  await page.click('#clear-filters');
  await expect(shots()).toHaveCount(5);
  await page.locator('#folder-list [data-folder="2026/11"]').click();
  await expect(shots()).toHaveCount(1);
  await page.locator('#folder-list [data-folder="2026/11"]').click();
  await expect(shots()).toHaveCount(5);

  // キーボード: / で検索、↓ で棚へ、F でお気に入り、Enter で詳細、C でコピー、Esc で閉じる
  await page.keyboard.press('/');
  await expect(page.locator('#search')).toBeFocused();
  await page.keyboard.type('function');
  await expect(shots()).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(shots().first()).toBeFocused();
  await page.keyboard.press('f');
  await expect(shots().first().locator('.star')).toHaveText('★');
  await page.keyboard.press('Enter');
  await expect(page.locator('#detail')).toBeVisible();
  await expect(page.locator('#d-text')).toHaveValue(/reduce/);
  await page.keyboard.press('c');
  await expect(page.locator('#toast')).toContainText('画像をコピーしました');
  await page.keyboard.press('Escape');
  await expect(page.locator('#detail')).toBeHidden();
  await page.keyboard.press('Escape'); // 検索を解除
  await expect(shots()).toHaveCount(5);
  await page.click('[data-lib=favorite]');
  await expect(shots()).toHaveCount(1);
  await page.click('[data-lib=all]');
  await expect(shots()).toHaveCount(5);
  // カードはホバーしても位置が変わらない（ポインタが端にあっても揺れない）
  const before = await shots().nth(2).boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height - 1);
  await page.waitForTimeout(300);
  expect(await shots().nth(2).boundingBox()).toEqual(before);
  await shots().first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(shots().nth(1)).toBeFocused();
  // ? でキーボード操作の一覧
  await page.keyboard.press('?');
  await expect(page.locator('#help')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
});

test('一括リネーム（プレビュー付き）・一括移動・名前の変更と、履歴から元に戻す', async () => {
  await launch();
  drop('invoice.png', 'スクリーンショット 2026-11-28 10.00.00.png');
  drop('meeting.png', 'スクリーンショット 2026-11-29 11.00.00.png');
  await expect(shots()).toHaveCount(2, { timeout: 10_000 });

  // 設定で規則を変えて、実際の画像でプレビュー
  await page.click('#tab-settings');
  await page.locator('.preset', { hasText: 'タグ別のフォルダ' }).click();
  await page.click('#preview-recent');
  await expect(page.locator('#rule-preview-list')).toContainText('請求書/2026-11/2026-11-28_請求書の件.png');
  await expect(page.locator('#rule-preview-list')).toContainText('予定/2026-11/2026-11-29_定例ミーティング.png');
  // 保存して、整理済みの全画像に当て直す（確認ダイアログにプレビュー）
  await page.click('#rule-apply-all');
  await expect(page.locator('#modal')).toBeVisible();
  await expect(page.locator('#modal-title')).toHaveText('2 枚の名前を付け直します');
  await page.click('#modal-ok');
  await expect(page.locator('#toast')).toContainText('2 枚の名前を付け直しました');
  expect(fs.existsSync(path.join(outputDir, '請求書', '2026-11', '2026-11-28_請求書の件.png'))).toBe(true);
  expect(fs.existsSync(path.join(outputDir, '予定', '2026-11', '2026-11-29_定例ミーティング.png'))).toBe(true);

  // 選択して移動（ダイアログの代わりにフォルダを直接渡す）
  const dest = path.join(root, '保管');
  const ids = await shots().evaluateAll((ns) => ns.map((n) => n.dataset.id));
  await page.evaluate(([i, d]) => window.shotdana.moveTo(i, d), [ids, dest]);
  await expect.poll(() => (fs.existsSync(dest) ? fs.readdirSync(dest).length : 0)).toBe(2);

  // 詳細から名前を変更
  await shot('定例ミーティング').click();
  await page.fill('#d-name', '定例会の案内');
  await page.keyboard.press('Enter');
  await expect(page.locator('#toast')).toContainText('「定例会の案内.png」に名前を変えました');
  expect(fs.existsSync(path.join(dest, '定例会の案内.png'))).toBe(true);

  // 履歴: 新しい順に並び、操作ごとに元に戻せる
  await page.click('#tab-history');
  const rows = page.locator('#history-list li');
  await expect(rows).toHaveCount(5);
  await expect(rows.nth(0)).toContainText('名前を変更');
  await expect(rows.nth(1)).toContainText('枚を「保管」へ移動');
  await expect(rows.nth(2)).toContainText('2 枚の名前を付け直し');
  await rows.nth(0).getByRole('button', { name: '元に戻す' }).click();
  await expect(rows.nth(0)).toContainText('戻し済み');
  await rows.nth(1).getByRole('button', { name: '元に戻す' }).click();
  await expect(rows.nth(1)).toContainText('戻し済み');
  await rows.nth(2).getByRole('button', { name: '元に戻す' }).click();
  await expect(rows.nth(2)).toContainText('戻し済み');
  expect(fs.existsSync(path.join(outputDir, '2026', '11', '2026-11-28_1000_請求書の件.png'))).toBe(true);
  expect(fs.existsSync(path.join(outputDir, '2026', '11', '2026-11-29_1100_定例ミーティング.png'))).toBe(true);
  expect(fs.existsSync(path.join(outputDir, '請求書'))).toBe(false);
  // Ctrl+Z でさらに直前（整理）を戻す
  await page.click('#tab-shelf');
  await shots().first().focus();
  await page.keyboard.press('Control+z');
  await expect(shots()).toHaveCount(1);
  expect(fs.readdirSync(watchDir)).toEqual(['スクリーンショット 2026-11-29 11.00.00.png']);
});

test('切り抜き・ぼかし・矢印を描いて新しい画像として保存し、元に戻せる', async () => {
  await launch();
  drop('invoice.png', 'スクリーンショット 2026-12-01 14.05.33.png');
  await expect(shots()).toHaveCount(1, { timeout: 10_000 });
  await shots().first().click();
  await page.keyboard.press('e');
  await expect(page.locator('#editor')).toBeVisible();
  const canvas = page.locator('#ed-canvas');
  await expect.poll(() => canvas.evaluate((c) => c.width)).toBe(520);
  const box = await canvas.boundingBox();
  const at = (x, y) => [box.x + (x / 520) * box.width, box.y + (y / 150) * box.height];
  const dragOn = async ([x1, y1], [x2, y2]) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 4 }); await page.mouse.up(); };
  // ぼかし（B）→ 矢印（A）→ 取り消し・やり直し → 切り抜き（K）
  await page.keyboard.press('b');
  await dragOn(at(20, 60), at(300, 100));
  await page.keyboard.press('a');
  await dragOn(at(400, 120), at(320, 70));
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+Shift+z');
  await page.keyboard.press('k');
  await dragOn(at(10, 10), at(410, 140));
  await page.click('#ed-save');
  await expect(page.locator('#editor')).toBeHidden();
  await expect(shots()).toHaveCount(2, { timeout: 10_000 });
  await expect(page.locator('#toast')).toContainText('_編集.png」として保存しました');
  const original = path.join(outputDir, '2026', '12', '2026-12-01_1405_請求書の件.png');
  const edited = path.join(outputDir, '2026', '12', '2026-12-01_1405_請求書の件_編集.png');
  expect(fs.existsSync(edited)).toBe(true);
  const size = await app.evaluate(({ nativeImage }, p) => nativeImage.createFromPath(p).getSize(), edited);
  expect(Math.abs(size.width - 400)).toBeLessThanOrEqual(3);
  expect(Math.abs(size.height - 130)).toBeLessThanOrEqual(3);
  // ぼかした部分は元と違う（モザイク）
  const diff = await app.evaluate(({ nativeImage }, [a, b]) => {
    const A = nativeImage.createFromPath(a).crop({ x: 30, y: 65, width: 200, height: 25 }).toBitmap();
    const B = nativeImage.createFromPath(b).crop({ x: 20, y: 55, width: 200, height: 25 }).toBitmap();
    let d = 0; for (let i = 0; i < A.length; i++) d += Math.abs(A[i] - B[i]);
    return d;
  }, [original, edited]);
  expect(diff).toBeGreaterThan(1000);
  await expect(shot('_編集').locator('.tag.edit')).toBeVisible();
  // 直前の操作（保存）を元に戻すと、編集した画像は消える
  await page.click('#undo-last');
  await expect(shots()).toHaveCount(1);
  expect(fs.existsSync(edited)).toBe(false);
  expect(fs.existsSync(original)).toBe(true);
});

test('はじめのガイド: 見張るフォルダを選び、今ある画像も整理して始める', async () => {
  const other = path.join(root, 'Pictures', 'Screenshots');
  fs.mkdirSync(other, { recursive: true });
  fs.copyFileSync(path.join(FIX, 'chat.png'), path.join(other, 'Screenshot 2026-12-01 101010.png'));
  fs.copyFileSync(path.join(FIX, 'meeting.png'), path.join(other, 'Screenshot 2026-12-01 111111.png'));
  watchDir = other; // OS の既定の保存先として見せる
  await launch({ guide: true });
  await expect(page.locator('#guide')).toBeVisible();
  await expect(page.locator('#guide-title')).toHaveText('Shotdana へようこそ');
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide-cands .guide-cand[aria-checked=true]')).toContainText(other);
  await expect(page.locator('#guide-cands .guide-cand[aria-checked=true]')).toContainText('スクショ 2 枚');
  await page.click('#guide-next');
  await expect(page.locator('#guide-existing-label')).toContainText('2 枚も整理する');
  await page.check('#guide-existing');
  await page.click('#guide-next');
  await expect(page.locator('#guide')).toBeHidden();
  await expect(shots()).toHaveCount(2, { timeout: 10_000 });
  // 次回は出ない
  await app.close();
  await launch({ guide: true });
  await page.waitForTimeout(500);
  await expect(page.locator('#guide')).toBeHidden();
});

test('名前の規則・プレビュー・再起動後も残る・ショートカットで直近を呼び出す', async () => {
  await launch();
  await page.click('#tab-settings');
  await page.fill('#name-rule', '{文字}_{年}{月}{日}');
  await page.fill('#folder-rule', '{年}年');
  await expect(page.locator('#rule-preview')).toContainText(/^\d{4}年\/請求書の件_\d{8}\.png$/);
  await page.click('#rule-form button[type=submit]');
  await expect(page.locator('#rule-saved')).toContainText('保存しました');
  // 見張るフォルダの画像で試す（動かさない）。一時停止中に置いた画像で確かめる
  await page.check('#set-paused');
  await expect(page.locator('#status-watch')).toHaveText('一時停止中');
  drop('invoice.png', 'Screenshot from 2026-11-30 08-00-00.png');
  await page.click('#preview-dry');
  await expect(page.locator('#rule-preview-list')).toContainText('2026年/請求書の件_20261130.png');
  expect(fs.existsSync(path.join(watchDir, 'Screenshot from 2026-11-30 08-00-00.png'))).toBe(true);
  await page.uncheck('#set-paused');
  await page.click('#organize-existing');
  await page.click('#tab-shelf');
  await expect(page.locator('.shot .name')).toHaveText('請求書の件_20261130.png', { timeout: 10_000 });
  expect(fs.existsSync(path.join(outputDir, '2026年', '請求書の件_20261130.png'))).toBe(true);
  drop('chat.png', 'Screenshot from 2026-10-01 08-00-00.png');
  await expect(shots()).toHaveCount(2, { timeout: 10_000 });

  // グローバルショートカットの代わりに同じ合図を送る: 直近（最後に整理した画像）が詳細で開く
  await page.fill('#search', '請求書');
  await expect(shots()).toHaveCount(1);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('summon-latest'));
  await expect(page.locator('#detail')).toBeVisible();
  await expect(page.locator('#d-name')).toHaveValue('山田さん_20261001');
  await expect(page.locator('#search')).toHaveValue('');
  expect(await page.evaluate(async () => (await window.shotdana.getState()).shortcutOk)).toBe(true);

  await app.close();
  await launch();
  await expect(shots()).toHaveCount(2);
  await page.click('#tab-settings');
  await expect(page.locator('#name-rule')).toHaveValue('{文字}_{年}{月}{日}');
});

test('遅い PC: まとめて整理している最中に新しいスクショが来ても、二重に扱わず最後に集計を出す', async () => {
  for (let i = 0; i < 6; i++) fs.copyFileSync(path.join(FIX, i % 2 ? 'chat.png' : 'meeting.png'), path.join(watchDir, `Screenshot 2026-11-30 at 9.0${i}.00 AM.png`));
  await launch({ ocrDelay: 700 });
  await page.click('#organize-existing-empty');
  // 一括処理の途中で、新しいスクショが 2 枚届く
  await expect(page.locator('#toast')).toContainText('整理しています… 1 / 6', { timeout: 15_000 });
  drop('invoice.png', 'Screenshot 2026-12-01 at 1.00.00 PM.png');
  drop('error.png', 'Screenshot 2026-12-01 at 1.00.05 PM.png');
  await expect(page.locator('#toast')).toContainText('6 枚を整理しました', { timeout: 30_000 });
  await expect(shots()).toHaveCount(8, { timeout: 30_000 });
  expect(fs.readdirSync(watchDir)).toEqual([]);
  // 同じ画像が二重に整理されていない（整理の操作は 8 件、ファイルも 8 枚）
  const ops = await page.evaluate(() => window.shotdana.history());
  expect(ops.filter((o) => o.kind === 'organize').length).toBe(8);
  const files = fs.readdirSync(outputDir, { recursive: true }).filter((f) => f.endsWith('.png'));
  expect(files.length).toBe(8);
  // 二重押しは 1 回だけ
  const r = await page.evaluate(() => Promise.all([window.shotdana.organizeExisting(), window.shotdana.organizeExisting()]));
  expect(r.filter((x) => x.running).length).toBeLessThanOrEqual(1);
});

test('無料版は 1 日 20 枚まで。「今ある画像も整理」と上限のお知らせ', async () => {
  // 22 枚を OCR するので、遅い CI でも終わるよう長めに待つ
  test.setTimeout(180_000);
  for (let i = 0; i < 22; i++) fs.copyFileSync(path.join(FIX, 'invoice.png'), path.join(watchDir, `Screenshot 2026-12-01 at 10.${String(i).padStart(2, '0')}.00 AM.png`));
  await launch();
  // 起動前からあった画像は、自動では動かさない
  await page.waitForTimeout(1500);
  await expect(page.locator('#shelf-empty')).toBeVisible();
  await page.click('#organize-existing-empty');
  await expect(page.locator('#toast')).toContainText('20 枚を整理しました（上限のため 2 枚はそのまま）', { timeout: 120_000 });
  await expect(shots()).toHaveCount(20);
  await expect(page.locator('#status-quota')).toHaveText('今日 20 / 20 枚');
  await expect(page.locator('#quota-banner')).toContainText('上限（20 枚）に達しました');
  expect(fs.readdirSync(watchDir).length).toBe(2);
  // 同じ画像なので 2 枚目以降は「重複」
  await expect(page.locator('#count-dup')).toHaveText('19');
  // 設定画面: Pro は準備中、お問い合わせ
  await page.click('#tab-settings');
  await expect(page.locator('.plan.pro')).toContainText('準備中');
  await expect(page.locator('#contact')).toBeVisible();
});

test('画面のスクリーンショット', async () => {
  await launch();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1280, 800));
  const samples = [
    ['invoice.png', 'スクリーンショット 2026-12-01 14.05.33.png'],
    ['error.png', 'スクリーンショット 2026-12-01 10.12.08.png'],
    ['chat.png', 'スクリーンショット 2026-11-30 15.20.41.png'],
    ['meeting.png', 'スクリーンショット 2026-11-28 17.40.10.png'],
    ['code.png', 'スクリーンショット 2026-11-27 11.02.45.png'],
    ['invoice.png', 'スクリーンショット 2026-11-12 13.30.00.png'],
    ['error.png', 'スクリーンショット 2026-10-20 09.03.55.png'],
  ];
  for (const [f, n] of samples) drop(f, n);
  await expect(shots()).toHaveCount(7, { timeout: 15_000 });
  const noToast = async () => { await page.evaluate(() => document.querySelector('#toast').classList.remove('show')); await page.waitForTimeout(300); };
  await shot('定例ミーティング').locator('.star').click({ force: true });
  await noToast();
  await page.screenshot({ path: 'docs/screenshot-shelf.png' });
  await page.fill('#search', '請求書');
  await expect(shots()).toHaveCount(2);
  await shots().first().click();
  await expect(page.locator('#detail')).toBeVisible();
  await noToast();
  await page.screenshot({ path: 'docs/screenshot-search.png' });
  await page.fill('#search', '');
  await expect(shots()).toHaveCount(7);
  await page.locator('#detail-close').click();
  await shots().nth(0).click({ modifiers: ['Control'] });
  await shots().nth(1).click({ modifiers: ['Control'] });
  await noToast();
  await page.screenshot({ path: 'docs/screenshot-select.png' });
  await page.keyboard.press('Escape');
  await shot('請求書の件').first().click();
  await page.click('#d-edit');
  await expect(page.locator('#editor')).toBeVisible();
  const box = await page.locator('#ed-canvas').boundingBox();
  const at = (x, y) => [box.x + (x / 520) * box.width, box.y + (y / 150) * box.height];
  const dragOn = async ([x1, y1], [x2, y2]) => { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 3 }); await page.mouse.up(); };
  await page.keyboard.press('r');
  await dragOn(at(22, 12), at(200, 58));
  await page.keyboard.press('a');
  await dragOn(at(340, 35), at(215, 35));
  await page.keyboard.press('b');
  await dragOn(at(300, 68), at(515, 100));
  await page.screenshot({ path: 'docs/screenshot-editor.png' });
  await page.keyboard.press('Escape');
  await page.click('#tab-history');
  await noToast();
  await page.screenshot({ path: 'docs/screenshot-history.png' });
  await page.click('#tab-settings');
  await page.click('#preview-recent');
  await noToast();
  await page.screenshot({ path: 'docs/screenshot-settings.png' });
  await page.click('#show-guide');
  await page.click('#tab-shelf', { force: true }).catch(() => {});
  await page.evaluate(() => { document.querySelector('#panel-settings').hidden = true; document.querySelector('#panel-shelf').hidden = false; });
  await page.click('#guide-next');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/screenshot-guide.png' });
});

test('新しい版のお知らせ（ローカルの確認先）・3 日後からのヒント・ご意見の送り先', async () => {
  const releases = [
    { tag_name: 'shotdana-v99.0.0', html_url: 'https://github.com/bubbleman3333/bosai_site/releases/tag/shotdana-v99.0.0', draft: false, prerelease: false },
    { tag_name: 'shotdana-v100.0.0', html_url: 'https://example.com/pre', draft: false, prerelease: true },
    { tag_name: 'komado-v200.0.0', html_url: 'https://example.com/komado', draft: false, prerelease: false },
  ];
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ headers: req.headers, method: req.method });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(releases));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = { SHOTDANA_RELEASES_URL: `http://127.0.0.1:${server.address().port}/releases` };
  // 初回起動から 5 日たったことにする
  fs.mkdirSync(userData, { recursive: true });
  fs.writeFileSync(path.join(userData, 'shotdana.json'), JSON.stringify({ schemaVersion: 1, settings: { launched: true, onboarded: true }, retention: { firstLaunchAt: Date.now() - 5 * 86_400_000 } }));
  try {
    await launch({ env });
    await expect(page.locator('#rt-update')).toBeVisible();
    await expect(page.locator('#rt-update-text')).toContainText('v99.0.0');
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('GET');
    expect(requests[0].headers['user-agent']).toBe('Shotdana-update-check');
    await page.locator('#rt-update-open').click();
    await expect.poll(() => app.evaluate(() => globalThis.retentionTest.opened.at(-1))).toBe(releases[0].html_url);
    await page.locator('#rt-update-skip').click();
    await expect(page.locator('#rt-update')).toBeHidden();

    await expect(page.locator('#rt-tip')).toBeVisible();
    await expect(page.locator('#rt-tip-text')).not.toHaveText('');
    await page.locator('#rt-tip-close').click();
    await expect(page.locator('#rt-tip')).toBeHidden();

    await page.locator('#tab-settings').click();
    await expect(page.locator('#rt-update-check')).toBeChecked();
    await page.locator('#rt-feedback').click();
    await expect.poll(() => app.evaluate(() => globalThis.retentionTest.opened.at(-1))).toMatch(/^mailto:[^?]+\?subject=/);
    const mail = await app.evaluate(() => globalThis.retentionTest.opened.at(-1));
    expect(decodeURIComponent(mail)).toContain('【ご意見】Shotdana');
    await page.locator('#rt-update-check').uncheck();

    // 再起動: 24 時間たっていないので問い合わせない。オフも残る。閉じたヒントはその日は出ない
    await app.close();
    await launch({ env });
    await page.waitForTimeout(1200);
    expect(requests).toHaveLength(1);
    await expect(page.locator('#rt-update')).toBeHidden();
    await expect(page.locator('#rt-tip')).toBeHidden();
    await page.locator('#tab-settings').click();
    await expect(page.locator('#rt-update-check')).not.toBeChecked();
  } finally {
    server.close();
  }
});
