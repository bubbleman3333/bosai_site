// 実際の Electron アプリを起動して操作する。xvfb などのディスプレイが要る。
const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

let app, page, dir;
const ROOT = path.join(__dirname, '..');

async function launch(env = {}) {
  app = await electron.launch({
    args: [ROOT, '--no-sandbox'],
    env: {
      ...process.env,
      HIKIDASHI_USER_DATA: dir,
      HIKIDASHI_SHOW_ON_START: '1',
      HIKIDASHI_SKIP_GUIDE: '1',
      HIKIDASHI_FAKE_PASTE: '1',
      HIKIDASHI_AUTOSTART_DIR: path.join(dir, 'autostart'),
      HIKIDASHI_RELEASES_URL: 'off', // 新しい版の確認で外に出ない（確かめるテストだけローカルに向ける）
      HIKIDASHI_NO_OPEN: '1',
      ...env,
    },
  });
  page = await app.firstWindow();
  await page.waitForSelector('#search');
  await expect(page.locator('#history-count')).not.toHaveText('');
}

async function relaunch(env) {
  await app.close();
  await launch(env);
}

test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hikidashi-e2e-'));
});

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  fs.rmSync(dir, { recursive: true, force: true });
});

const writeClip = (text) => app.evaluate(({ clipboard }, t) => clipboard.writeText(t), text);
const readClip = () => app.evaluate(({ clipboard }) => clipboard.readText());
// 単色の画像をクリップボードに入れる
const writeImage = (n, w = 40, h = 20) => app.evaluate(({ clipboard, nativeImage }, [n, w, h]) => {
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) buf.set([(n * 40) % 256, (n * 90) % 256, 200, 255], i * 4);
  clipboard.writeImage(nativeImage.createFromBitmap(buf, { width: w, height: h }));
}, [n, w, h]);
const clipImageSize = () => app.evaluate(({ clipboard }) => clipboard.readImage().getSize());
const pastes = () => app.evaluate(() => globalThis.hikidashiTest.pastes);
const isVisible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible());
// コピーするとウィンドウが隠れる（すぐ貼り付けられるように）ので、続けて操作するときは出し直す
const showWin = async () => {
  await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.show(); w.focus(); });
  await page.waitForTimeout(100);
};
const items = () => page.locator('#history-list .item');
const tplItems = () => page.locator('#template-list .item');
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

async function copyTexts(...texts) {
  for (const t of texts) {
    await writeClip(t);
    await expect(items().first()).toContainText(t.slice(0, 10), { timeout: 5000 });
  }
}

test('コピーした文字が履歴にたまり、検索して Enter でコピーし直せる', async () => {
  await launch();
  await writeClip('最初のコピー');
  await expect(items()).toHaveCount(1, { timeout: 5000 });
  await writeClip('二番目 ＡＢＣ');
  await expect(items().first()).toContainText('二番目');
  await page.fill('#search', '最初');
  await expect(items()).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('最初のコピー');
  await expect.poll(isVisible).toBe(false);
  expect(await pastes()).toBe(0); // 自動貼り付けは初期状態でオフ
  await showWin();
  await page.fill('#search', '');
  await expect(items().first()).toContainText('最初のコピー');
  // プレビュー欄に全体が出る
  await writeClip('1行目\n2行目\n3行目はとても長い文章がつづきます');
  await expect(items().first()).toContainText('1行目');
  await expect(page.locator('#history-preview pre')).toHaveText('1行目\n2行目\n3行目はとても長い文章がつづきます');
  await expect(page.locator('#history-preview')).toContainText('3 行');
});

test('ピン留めは「ピン以外を消す」で残る。一時停止中は記録しない', async () => {
  await launch();
  await copyTexts('残したい', '消える');
  await page.locator('#history-list .item', { hasText: '残したい' }).getByRole('button', { name: 'ピン留め' }).click();
  await page.click('#clear-history');
  await expect(items()).toHaveCount(1);
  await expect(items()).toContainText('残したい');

  await page.click('#tab-settings');
  await page.check('#set-paused');
  await writeClip('記録されないはず');
  await page.waitForTimeout(1500);
  await page.click('#tab-history');
  await expect(page.locator('#paused-banner')).toBeVisible();
  await expect(items()).toHaveCount(1);
});

test('自動貼り付け: Enter で貼り付け、Shift+Enter はコピーだけ', async () => {
  await launch();
  await copyTexts('貼る文字', '別の文字');
  await page.click('#tab-settings');
  await expect(page.locator('#paste-note')).not.toHaveText('');
  await page.check('#set-autopaste');
  await page.click('#tab-history');
  await expect(page.locator('#history-hint')).toContainText('Enter 貼り付け');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('貼る文字');
  await expect.poll(pastes).toBe(1);
  await showWin();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+Enter');
  await expect.poll(readClip).toBe('別の文字');
  await page.waitForTimeout(400);
  expect(await pastes()).toBe(1);
  // 設定は再起動後も残る
  await relaunch();
  await page.click('#tab-settings');
  await expect(page.locator('#set-autopaste')).toBeChecked();
});

test('数字キー 1〜9 ですぐ選ぶ。検索中は文字として入り、Ctrl+数字はいつでも使える', async () => {
  await launch();
  await copyTexts('三番目', '二番目', '一番目');
  await expect(page.locator('#history-list .item .num').first()).toHaveText('1');
  await page.keyboard.press('2');
  await expect.poll(readClip).toBe('二番目');
  await showWin();
  // 使ったものは先頭へ
  await expect(items().first()).toContainText('二番目');
  await page.fill('#search', '番目');
  await page.keyboard.press('3');
  await expect(page.locator('#search')).toHaveValue('番目3');
  await page.fill('#search', '番目');
  await page.keyboard.press(`${mod}+3`);
  await expect.poll(readClip).toBe('三番目');
  await showWin();
  // 設定で切れる
  await page.click('#tab-settings');
  await page.uncheck('#set-numberkeys');
  await page.click('#tab-history');
  await page.fill('#search', '');
  await page.keyboard.press('2');
  await expect(page.locator('#search')).toHaveValue('2');
});

test('テキスト変換: Ctrl+T で変換メニュー、番号で選んでコピー', async () => {
  await launch();
  await writeClip('  Hello World  ');
  await expect(items()).toHaveCount(1, { timeout: 5000 });
  await writeClip('ｶﾀｶﾅ abc\n２行目');
  await expect(items()).toHaveCount(2, { timeout: 5000 });
  await page.keyboard.press(`${mod}+t`);
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#menu-list .menu-item')).toHaveCount(12);
  await page.keyboard.press('2'); // 全角にする
  await expect.poll(readClip).toBe('カタカナ　ａｂｃ\n２行目');
  await showWin();
  await page.fill('#search', 'hello');
  await page.keyboard.press(`${mod}+t`);
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); // 6 番目: 前後の空白を削除
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('Hello World');
  await showWin();
  // マウスでも使える
  await page.fill('#search', 'hello');
  await page.locator('#history-list .item').first().hover();
  await page.locator('#history-list .item').first().getByRole('button', { name: '変換' }).click();
  await page.locator('#menu-list .menu-item', { hasText: '大文字' }).click();
  await expect.poll(readClip).toBe('HELLO WORLD');
});

test('画像の履歴: サムネイルが出て、無料版は 5 件まで。選ぶと画像がコピーされる', async () => {
  await launch();
  for (let n = 1; n <= 6; n++) {
    await writeImage(n, 40 + n, 20);
    await expect(page.locator('#history-list .item[data-type=image]').first()).toContainText(`${40 + n}×20`, { timeout: 5000 });
  }
  await expect(page.locator('#history-list .item[data-type=image]')).toHaveCount(5);
  await expect(page.locator('#history-list .thumb').first()).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(page.locator('#history-count')).toContainText('画像 5 / 5');
  await expect(page.locator('#history-filters .chip', { hasText: '画像' })).toBeVisible();
  await expect(page.locator('#history-preview img')).toBeVisible();
  // 画像ファイルも 5 つだけ残る
  await expect.poll(() => fs.readdirSync(path.join(dir, 'images')).length).toBe(5);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(clipImageSize).toEqual({ width: 45, height: 20 });
  await showWin();
  await expect(page.locator('#history-list .item').first()).toContainText('45×20');
  // 画像を記録しない設定
  await page.click('#tab-settings');
  await page.uncheck('#set-images');
  await writeImage(9, 99, 20);
  await page.waitForTimeout(1600);
  await page.click('#tab-history');
  await expect(page.locator('#history-list .item', { hasText: '99×20' })).toHaveCount(0);
});

test('ピン留めのフォルダ: Ctrl+G でフォルダに入れて、絞り込める', async () => {
  await launch();
  await copyTexts('住所 東京都', '口座番号 1234', 'ただのメモ');
  await page.fill('#search', '住所');
  await page.keyboard.press(`${mod}+g`);
  await expect(page.locator('#menu-input')).toBeFocused();
  await page.keyboard.type('仕事');
  await page.keyboard.press('Enter');
  await expect(page.locator('#history-filters .chip', { hasText: '仕事' })).toBeVisible();
  await page.fill('#search', '口座');
  await page.keyboard.press(`${mod}+g`);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter'); // 既存の「仕事」
  await page.fill('#search', '');
  await page.keyboard.press('Alt+ArrowRight'); // ピン
  await page.keyboard.press('Alt+ArrowRight'); // 仕事
  await expect(page.locator('#history-filters .chip[aria-pressed=true]')).toContainText('仕事');
  await expect(items()).toHaveCount(2);
  await expect(page.locator('#history-list .item').first()).toContainText('📁 仕事');
  await page.click('#clear-history');
  await page.keyboard.press('Alt+ArrowLeft');
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(items()).toHaveCount(2);
});

test('記録しないもの: カード番号・除外パターン・除外アプリ', async () => {
  await launch({ HIKIDASHI_FAKE_ACTIVE_APP: 'KeePassXC' });
  await copyTexts('ふつうのメモ');
  await writeClip('4111 1111 1111 1111');
  await page.click('#tab-settings');
  await page.fill('#set-patterns', '社外秘\n/^PW:/i');
  await page.locator('#set-patterns').blur();
  await page.click('#tab-history');
  await writeClip('これは社外秘の資料');
  await page.waitForTimeout(900);
  await writeClip('pw: secret');
  await page.waitForTimeout(900);
  await writeClip('記録される');
  await expect(items().first()).toContainText('記録される', { timeout: 5000 });
  await expect(items()).toHaveCount(2);
  // 除外アプリ（テストでは前面のアプリ名を KeePassXC にしている）
  await page.click('#tab-settings');
  await page.fill('#set-apps', 'keepass');
  await page.locator('#set-apps').blur();
  await page.click('#tab-history');
  await writeClip('パスワード管理アプリからのコピー');
  await page.waitForTimeout(1500);
  await expect(items()).toHaveCount(2);
});

test('定型文: {入力:…} と {選択:…} を聞いてから展開。新規作成・フォルダ・無料版の上限', async () => {
  await launch();
  await page.click('#tab-templates');
  await page.locator('#template-list .item', { hasText: 'お礼（メール）' }).click();
  await page.fill('#input-fields input', '佐藤');
  await expect(page.locator('#input-preview')).toContainText('佐藤 様');
  await page.click('#input-form button[type=submit]');
  await expect.poll(readClip).toContain('佐藤 様\n\nお世話になっております。');
  await expect.poll(isVisible).toBe(false);
  await showWin();

  // 選択肢
  await page.fill('#tpl-search', '打ち合わせ');
  await page.keyboard.press('Enter');
  await expect(page.locator('#input-fields select')).toHaveCount(1);
  await page.selectOption('#input-fields select', '午後');
  await expect(page.locator('#input-preview')).toContainText('午後');
  await page.keyboard.press('Shift+Enter');
  await expect.poll(readClip).toMatch(/^次回の打ち合わせ候補です。\n・\d+月\d+日\(月\) 午後\n・\d+月\d+日\(水\) 午後$/);
  await showWin();
  await page.fill('#tpl-search', '');

  // 新規作成（Ctrl+N）。変数ボタンで差し込み、見本が出る
  await page.keyboard.press(`${mod}+n`);
  await page.fill('#tpl-name', '請求番号');
  await page.fill('#tpl-folder', '経理');
  await page.fill('#tpl-body', '請求番号 ');
  await page.locator('#var-buttons .var', { hasText: '{連番}' }).click();
  await expect(page.locator('#tpl-body')).toHaveValue('請求番号 {連番}');
  await expect(page.locator('#tpl-live-preview')).toHaveText('請求番号 1');
  await page.keyboard.press(`${mod}+Enter`);
  await expect(page.locator('#tpl-form')).toBeHidden();
  await expect(page.locator('#template-count')).toContainText('5 / 5');
  await expect(page.locator('#tpl-filters .chip', { hasText: '経理' })).toBeVisible();

  // 連番は使うたびに増える
  for (const n of [1, 2]) {
    await page.fill('#tpl-search', '請求番号');
    await page.keyboard.press('Enter');
    await expect.poll(readClip).toBe(`請求番号 ${n}`);
    await showWin();
  }
  await page.fill('#tpl-search', '');

  // フォルダで絞り込み
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page.locator('#tpl-filters .chip[aria-pressed=true]')).toContainText('メール');
  await expect(tplItems()).toHaveCount(2);
  await page.keyboard.press('Alt+ArrowLeft');

  // 6 件目は無料版の上限
  await page.click('#new-template');
  await page.fill('#tpl-name', '6件目');
  await page.fill('#tpl-body', 'x');
  await page.click('#tpl-form button[type=submit]');
  await expect(page.locator('#tpl-error')).toContainText('5 件まで');
});

test('定型文: ドラッグとキーボードで並べ替え、よく使う順', async () => {
  await launch();
  await page.click('#tab-templates');
  const names = () => page.locator('#template-list .item .name').allTextContents();
  expect(await names()).toEqual(['お礼（メール）', '今日の日付', '受付しました', '打ち合わせの候補']);
  await page.locator('#template-list .item', { hasText: '受付しました' }).dragTo(page.locator('#template-list .item', { hasText: 'お礼（メール）' }));
  await expect.poll(names).toEqual(['受付しました', 'お礼（メール）', '今日の日付', '打ち合わせの候補']);
  // キーボード: 3 番目を Alt+↑ で上へ
  await page.locator('#tpl-search').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Alt+ArrowUp');
  await expect.poll(names).toEqual(['受付しました', '今日の日付', 'お礼（メール）', '打ち合わせの候補']);
  // 「今日の日付」を 2 回使うと、よく使う順で先頭に
  for (let i = 0; i < 2; i++) {
    await page.fill('#tpl-search', '今日の日付');
    await page.keyboard.press('Enter');
    await expect.poll(readClip).toMatch(/^\d{4}\/\d{2}\/\d{2}（.）$/);
    await showWin();
  }
  await page.fill('#tpl-search', '');
  await page.selectOption('#tpl-sort', 'frequent');
  await expect.poll(async () => (await names())[0]).toBe('今日の日付');
  await expect(page.locator('#template-list .item').first()).toContainText('2 回使用');
  // 並べ替えた順は再起動後も残る
  await page.selectOption('#tpl-sort', 'manual');
  await relaunch();
  await page.click('#tab-templates');
  expect(await names()).toEqual(['受付しました', '今日の日付', 'お礼（メール）', '打ち合わせの候補']);
});

test('定型文の書き出しと読み込み（JSON）', async () => {
  await launch();
  const out = path.join(dir, 'export.json');
  await app.evaluate(({ dialog }, file) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: file }); }, out);
  await page.click('#tab-templates');
  await page.click('#export-templates');
  await expect(page.locator('#toast')).toContainText('4 件を書き出しました');
  const json = JSON.parse(fs.readFileSync(out, 'utf8'));
  expect(json.app).toBe('hikidashi');
  expect(json.templates).toHaveLength(4);

  const inFile = path.join(dir, 'import.json');
  fs.writeFileSync(inFile, JSON.stringify({ templates: [...json.templates, { name: '読み込んだ1', body: 'A', folder: '新しい' }, { name: '読み込んだ2', body: 'B' }] }));
  await app.evaluate(({ dialog }, file) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] }); }, inFile);
  await page.click('#import-templates');
  await expect(page.locator('#toast')).toContainText('1 件を読み込みました');
  await expect(page.locator('#toast')).toContainText('同じもの 4 件');
  await expect(page.locator('#toast')).toContainText('上限で 1 件');
  await expect(tplItems()).toHaveCount(5);
  await expect(page.locator('#tpl-filters .chip', { hasText: '新しい' })).toBeVisible();

  fs.writeFileSync(inFile, '{"hello": 1}');
  await page.click('#import-templates');
  await expect(page.locator('#toast')).toContainText('Hikidashi の定型文ファイルではありません');
});

test('ショートカットの変更（キーを押して登録）と元に戻す', async () => {
  await launch();
  const registered = (acc) => app.evaluate(({ globalShortcut }, a) => globalShortcut.isRegistered(a), acc);
  await page.click('#tab-settings');
  await expect(page.locator('#shortcut-label')).toHaveText('Ctrl + Shift + V');
  await page.click('#shortcut-change');
  await expect(page.locator('#shortcut-capture')).toContainText('押してください');
  await page.keyboard.press('Control+Shift');
  await page.keyboard.press('KeyK'); // 修飾キーなし → エラー
  await expect(page.locator('#shortcut-capture')).toContainText('一緒に押して');
  await page.keyboard.press('Control+Alt+KeyK');
  await expect(page.locator('#shortcut-capture')).toContainText('Ctrl + Alt + K に変更しました');
  await expect(page.locator('#shortcut-label')).toHaveText('Ctrl + Alt + K');
  await expect.poll(() => registered('Control+Alt+K')).toBe(true);
  expect(await registered('CommandOrControl+Shift+V')).toBe(false);
  // 新しいショートカットで開閉できる（登録されたコールバックを直接呼ぶ代わりに隠して開き直す）
  await relaunch();
  await page.click('#tab-settings');
  await expect(page.locator('#shortcut-label')).toHaveText('Ctrl + Alt + K');
  await page.click('#shortcut-reset');
  await expect(page.locator('#shortcut-label')).toHaveText('Ctrl + Shift + V');
  await expect.poll(() => registered('CommandOrControl+Shift+V')).toBe(true);
});

test('Pro: ライセンス欄は product_id が未設定なら準備中、購入ボタンも出さない', async () => {
  await launch({ HIKIDASHI_GUMROAD_PRODUCT_ID: '', HIKIDASHI_PURCHASE_URL: '' });
  await page.click('#tab-settings');
  await expect(page.locator('#license-pending')).toBeVisible();
  await expect(page.locator('#license-form')).toBeHidden();
  await expect(page.locator('#purchase')).toBeHidden();
  await expect(page.locator('#plan-text')).toContainText('無料版');
});

test('Pro: Gumroad のライセンス確認で Pro になり、通信できなくても一定期間は Pro のまま', async () => {
  const requests = [];
  let online = true;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const p = new URLSearchParams(body);
      requests.push(Object.fromEntries(p));
      if (!online) { req.socket.destroy(); return; }
      res.setHeader('Content-Type', 'application/json');
      if (p.get('product_id') === 'prod_test' && p.get('license_key') === 'GOOD-KEY-1234-5678') {
        res.end(JSON.stringify({ success: true, uses: 1, purchase: { email: 'buyer@example.com' } }));
      } else {
        res.statusCode = 404;
        res.end(JSON.stringify({ success: false, message: 'That license does not exist for the provided product.' }));
      }
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const env = {
    HIKIDASHI_GUMROAD_PRODUCT_ID: 'prod_test',
    HIKIDASHI_LICENSE_VERIFY_URL: `http://127.0.0.1:${server.address().port}/verify`,
    HIKIDASHI_PURCHASE_URL: 'https://example.com/buy',
  };
  try {
    await launch(env);
    await page.click('#tab-settings');
    await expect(page.locator('#license-form')).toBeVisible();
    await expect(page.locator('#purchase')).toBeVisible();
    await page.fill('#license-key', 'WRONG');
    await page.press('#license-key', 'Enter');
    await expect(page.locator('#license-error')).toContainText('does not exist');
    await page.fill('#license-key', 'GOOD-KEY-1234-5678');
    await page.click('#license-activate');
    await expect(page.locator('#pro-badge')).toBeVisible();
    await expect(page.locator('#license-info')).toContainText('GOOD••••5678');
    await expect(page.locator('#license-info')).toContainText('buyer@example.com');
    await expect(page.locator('#purchase')).toBeHidden();
    expect(requests.at(-1)).toMatchObject({ product_id: 'prod_test', license_key: 'GOOD-KEY-1234-5678', increment_uses_count: 'true' });
    await page.click('#tab-templates');
    await expect(page.locator('#template-count')).toHaveText('4 件');
    // 保存ファイルにはキーが残る（次回の確認用）
    // 通信できないときは Pro のまま、残り日数を出す
    online = false;
    await page.click('#tab-settings');
    await page.click('#license-recheck');
    await expect(page.locator('#license-info')).toContainText('あと 14 日');
    await expect(page.locator('#pro-badge')).toBeVisible();
    expect(requests.at(-1).increment_uses_count).toBe('false');
    // 最後の確認から 15 日たったことにすると Pro は止まる
    await app.close();
    const file = path.join(dir, 'hikidashi.json');
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    saved.license.lastOkAt -= 15 * 86_400_000;
    saved.license.lastCheckAt = saved.license.lastOkAt;
    fs.writeFileSync(file, JSON.stringify(saved));
    await launch(env);
    await page.click('#tab-settings');
    await expect(page.locator('#pro-badge')).toBeHidden();
    await expect(page.locator('#license-info')).toContainText('Pro が止まっています');
    // つながれば戻る
    online = true;
    await page.click('#license-recheck');
    await expect(page.locator('#pro-badge')).toBeVisible();
    await page.click('#license-remove');
    await expect(page.locator('#license-form')).toBeVisible();
    await expect(page.locator('#pro-badge')).toBeHidden();
  } finally {
    server.close();
  }
});

test('初回ガイドをキーボードだけで進め、自動貼り付けを選べる。2 回目からは出ない', async () => {
  await launch({ HIKIDASHI_SKIP_GUIDE: '' });
  await expect(page.locator('#guide')).toBeVisible();
  await expect(page.locator('#guide-next')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.guide-page[data-step="1"]')).toBeVisible();
  await page.keyboard.press('Shift+Tab'); // 戻る
  await page.keyboard.press('Shift+Tab'); // 閉じる
  await page.keyboard.press('Shift+Tab'); // チェックボックス
  await expect(page.locator('#guide-autopaste')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#guide-autopaste')).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#guide-next')).toHaveText('はじめる');
  await page.keyboard.press('Enter');
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#search')).toBeFocused();
  await relaunch({ HIKIDASHI_SKIP_GUIDE: '' });
  await expect(page.locator('#guide')).toBeHidden();
  await page.click('#tab-settings');
  await expect(page.locator('#set-autopaste')).toBeChecked();
  await page.click('#show-guide');
  await expect(page.locator('#guide')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#guide')).toBeHidden();
});

test('キーボードだけで: タブ切り替え・キー一覧・削除・ピン・Esc', async () => {
  await launch();
  await copyTexts('A を消す', 'B をピン');
  await page.keyboard.press('F1');
  await expect(page.locator('#keys-help')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#keys-help')).toBeHidden();
  await page.keyboard.press(`${mod}+p`);
  await expect(page.locator('#history-list .item.pinned')).toContainText('B をピン');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press(`${mod}+d`);
  await expect(items()).toHaveCount(1);
  await page.keyboard.press('Control+Tab');
  await expect(page.locator('#tab-templates')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#tpl-search')).toBeFocused();
  await page.keyboard.press(`${mod}+e`);
  await expect(page.locator('#tpl-form')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tpl-form')).toBeHidden();
  await page.keyboard.press('Control+Tab');
  await expect(page.locator('#tab-settings')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Control+Shift+Tab');
  await page.keyboard.press('Control+Shift+Tab');
  await expect(page.locator('#search')).toBeFocused();
  await page.keyboard.type('xyz');
  await page.keyboard.press('Escape');
  await expect(page.locator('#search')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect.poll(isVisible).toBe(false);
});

test('見た目と起動: ダークモード・ウィンドウの位置・OS 起動時の自動起動', async () => {
  await launch();
  await page.click('#tab-settings');
  await page.selectOption('#set-theme', 'dark');
  await expect.poll(() => app.evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors)).toBe(true);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(30, 26, 23)');
  await page.selectOption('#set-theme', 'light');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(251, 248, 243)');
  await page.check('#set-login');
  const desktop = path.join(dir, 'autostart', 'hikidashi.desktop');
  await expect.poll(() => fs.existsSync(desktop)).toBe(true);
  expect(fs.readFileSync(desktop, 'utf8')).toContain('--hidden');
  await page.uncheck('#set-login');
  await expect.poll(() => fs.existsSync(desktop)).toBe(false);
  // マウスの近く（既定）: マウスの右下に出て、画面の中に収まる
  const place = () => app.evaluate(({ BrowserWindow, screen }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.hide();
    globalThis.hikidashiTest.show();
    const cursor = screen.getCursorScreenPoint();
    return { bounds: w.getBounds(), cursor, area: screen.getDisplayNearestPoint(cursor).workArea };
  });
  let r = await place();
  expect(r.bounds.x).toBeGreaterThanOrEqual(r.area.x);
  expect(r.bounds.y).toBeGreaterThanOrEqual(r.area.y);
  expect(r.bounds.x + r.bounds.width).toBeLessThanOrEqual(r.area.x + r.area.width);
  expect(r.bounds.y + r.bounds.height).toBeLessThanOrEqual(r.area.y + r.area.height);
  await page.selectOption('#set-position', 'center');
  r = await place();
  expect(Math.abs(r.bounds.x + r.bounds.width / 2 - (r.area.x + r.area.width / 2))).toBeLessThanOrEqual(2);
});

test('v0.1 のデータ（schemaVersion 1）を引き継ぎ、控えを残す', async () => {
  const v1 = {
    schemaVersion: 1,
    history: [{ id: 'old1', text: 'v0.1 で保存した文字', at: Date.now() - 60_000, pinned: true }, { id: 'old2', text: 'もう一つ', at: Date.now() - 120_000, pinned: false }],
    templates: [{ id: 'mine', name: '自分の定型文', body: '{日付} です' }],
    settings: { halfWidthOnCopy: true, paused: false, shortcut: 'CommandOrControl+Shift+V', pro: false, launched: true },
  };
  fs.writeFileSync(path.join(dir, 'hikidashi.json'), JSON.stringify(v1));
  await launch({ HIKIDASHI_SKIP_GUIDE: '' });
  await page.keyboard.press('Escape'); // 新機能のガイドを閉じる
  await expect(items()).toHaveCount(2);
  await expect(page.locator('#history-list .item.pinned')).toContainText('v0.1 で保存した文字');
  await page.click('#tab-templates');
  await expect(tplItems()).toHaveCount(1);
  await expect(tplItems().first()).toContainText('自分の定型文');
  await page.click('#tab-settings');
  await expect(page.locator('#set-halfwidth')).toBeChecked();
  expect(JSON.parse(fs.readFileSync(path.join(dir, 'hikidashi.v1.bak.json'), 'utf8'))).toEqual(v1);
  await app.close();
  app = null;
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'hikidashi.json'), 'utf8'));
  expect(saved.schemaVersion).toBe(2);
  expect(saved.history.map((h) => h.id)).toEqual(['old1', 'old2']);
});

test('全角を半角にそろえる設定、データは再起動後も残る', async () => {
  await launch();
  await page.click('#tab-settings');
  await page.check('#set-halfwidth');
  await page.click('#tab-history');
  await writeClip('ＴＥＬ：０３－１２３４');
  await expect(items()).toHaveCount(1, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('TEL:03-1234');
  await relaunch();
  await expect(items().first()).toContainText('TEL:03-1234');
  await page.click('#tab-settings');
  await expect(page.locator('#set-halfwidth')).toBeChecked();
});

test('画面のスクリーンショット', async () => {
  await launch({ HIKIDASHI_FAKE_PASTE: '' });
  const shot = async (name) => {
    await page.evaluate(() => document.getElementById('toast').classList.remove('show'));
    await page.screenshot({ path: `docs/${name}.png` });
  };
  await writeImage(3, 320, 180);
  await expect(page.locator('#history-list .item[data-type=image]')).toHaveCount(1, { timeout: 5000 });
  for (const t of ['〒100-0001 東京都千代田区千代田1-1', 'https://example.com/docs/manual', '会議は 14:00 から第2会議室です', '請求書の件、承知しました。\n明日中にお送りします。\nよろしくお願いいたします。']) {
    await writeClip(t);
    await expect(items().first()).toContainText(t.slice(0, 8), { timeout: 5000 });
  }
  await page.fill('#search', '〒');
  await page.keyboard.press(`${mod}+g`);
  await page.keyboard.type('よく使う');
  await page.keyboard.press('Enter');
  await page.fill('#search', '');
  await page.keyboard.press('ArrowDown');
  await page.mouse.move(0, 0);
  await shot('screenshot-history');
  await page.keyboard.press(`${mod}+t`);
  await shot('screenshot-transform');
  await page.keyboard.press('Escape');
  await page.click('#tab-templates');
  await page.mouse.move(0, 0);
  await shot('screenshot-templates-list');
  await page.locator('#template-list .item', { hasText: '受付しました' }).click();
  await page.fill('#input-fields input', '田中');
  await shot('screenshot-template');
  await page.click('#input-cancel');
  await page.click('#tab-settings');
  await shot('screenshot-settings');
  await page.selectOption('#set-theme', 'dark');
  await page.click('#tab-history');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);
  await shot('screenshot-dark');
});

test('新しい版のお知らせ（ローカルの確認先）・3 日後からのヒント・ご意見の送り先', async () => {
  const releases = [
    { tag_name: 'hikidashi-v99.0.0', html_url: 'https://github.com/bubbleman3333/bosai_site/releases/tag/hikidashi-v99.0.0', draft: false, prerelease: false },
    { tag_name: 'hikidashi-v100.0.0', html_url: 'https://example.com/pre', draft: false, prerelease: true },
    { tag_name: 'komado-v200.0.0', html_url: 'https://example.com/komado', draft: false, prerelease: false },
  ];
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ url: req.url, headers: req.headers, method: req.method });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(releases));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/releases`;
  // 初回起動から 5 日たったことにする
  fs.writeFileSync(path.join(dir, 'hikidashi.json'), JSON.stringify({ schemaVersion: 2, retention: { firstLaunchAt: Date.now() - 5 * 86_400_000 } }));
  try {
    await launch({ HIKIDASHI_RELEASES_URL: url });
    await expect(page.locator('#rt-update')).toBeVisible();
    await expect(page.locator('#rt-update-text')).toContainText('v99.0.0');
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('GET');
    expect(requests[0].headers['user-agent']).toBe('Hikidashi-update-check');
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
    expect(decodeURIComponent(mail)).toContain('【ご意見】Hikidashi');
    await page.locator('#rt-update-check').uncheck();

    // 再起動: 24 時間たっていないので問い合わせない。オフも残る。閉じたヒントはその日は出ない
    await relaunch({ HIKIDASHI_RELEASES_URL: url });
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

test('初回起動の直後はヒントを出さず、確認先が off なら問い合わせない', async () => {
  await launch();
  await page.waitForTimeout(800);
  await expect(page.locator('#rt-tip')).toBeHidden();
  await expect(page.locator('#rt-update')).toBeHidden();
  expect(await app.evaluate(() => globalThis.retentionTest.checks)).toBe(0);
});
