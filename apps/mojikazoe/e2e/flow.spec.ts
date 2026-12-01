import { expect, test } from '@playwright/test';
import { editor, openTab, statValue, type } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('入力するとリアルタイムで各数値が出る', async ({ page }) => {
  await type(page, 'あい う\nえ　お。\n\nHello world');
  await expect(page.getByTestId('count-main')).toHaveText('16');
  await expect(page.getByTestId('count-total')).toHaveText('22');
  await openTab(page, '数える');
  expect(await statValue(page, '文字数（空白・改行を含む）')).toBe('22 字');
  expect(await statValue(page, '文字数（改行を除く）')).toBe('19 字');
  expect(await statValue(page, '文字数（空白・改行を除く）')).toBe('16 字');
  expect(await statValue(page, 'バイト数（UTF-8）')).toBe('36 バイト');
  expect(await statValue(page, '行数')).toBe('4 行');
  expect(await statValue(page, '段落数')).toBe('3');
  expect(await statValue(page, '原稿用紙（400 字詰め）')).toBe('4 行（1 枚目の途中）');
  expect(await statValue(page, '読む時間の目安')).toBe('約 2 秒');
});

test('絵文字・合成文字も見た目どおり 1 字', async ({ page }) => {
  await type(page, '👨‍👩‍👧🇯🇵が');
  await expect(page.getByTestId('count-main')).toHaveText('3');
});

test('範囲を選択すると選択中の文字数が出る', async ({ page }) => {
  await type(page, 'あいうえおかきくけこ');
  await editor(page).evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(2, 7);
    el.dispatchEvent(new Event('select'));
  });
  await expect(page.getByTestId('sel-count')).toContainText('5');
});

test('目標文字数: 不足→範囲内→オーバーを色と文で示す', async ({ page }) => {
  await openTab(page, '目標・媒体');
  await page.getByRole('button', { name: '400 字以内' }).click();
  await type(page, 'あ'.repeat(300));
  const msg = page.getByTestId('target-msg');
  await expect(msg).toContainText('あと 60 字');
  await expect(page.locator('.target-status')).toHaveClass(/st-under/);
  await type(page, 'あ'.repeat(380));
  await expect(msg).toContainText('範囲内');
  await expect(page.locator('.target-status')).toHaveClass(/st-ok/);
  await type(page, 'あ'.repeat(412));
  await expect(msg).toContainText('12 字オーバー');
  await expect(page.locator('.target-status')).toHaveClass(/st-over/);
  await expect(page.locator('.strip-target')).toContainText('12 字オーバー');
  // 範囲指定を自分で入れる
  await page.getByRole('radio', { name: '〜から〜字' }).check();
  await page.getByLabel('下限の文字数').fill('1,200');
  await page.getByLabel('上限の文字数').fill('１６００');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await expect(page.locator('.target-count')).toContainText('1,200〜1,600 字');
  await expect(msg).toContainText('あと 788 字');
  // 不正な値
  await page.getByLabel('下限の文字数').fill('0');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('1 以上');
  await page.getByRole('button', { name: '目標を解除' }).click();
  await expect(page.locator('.target-status')).toHaveCount(0);
});

test('媒体プリセットの切り替え（X の重み付け・Instagram・ES）', async ({ page }) => {
  await openTab(page, '目標・媒体');
  await page.getByLabel('媒体を選ぶ').selectOption('x');
  await type(page, `${'あ'.repeat(100)} https://example.com/long/path`);
  const box = page.getByTestId('preset-result');
  // 200 + 空白 1 + URL 23 = 224 → 残り 56（全角換算 28）
  await expect(box).toContainText('残り');
  await expect(box).toContainText('56（全角換算 28 字）');
  await expect(page.getByTestId('strip-remaining')).toHaveText('28');
  await type(page, 'あ'.repeat(141));
  await expect(box).toContainText('オーバー');
  await expect(box).toHaveClass(/st-over/);
  await page.getByLabel('媒体を選ぶ').selectOption('instagram-caption');
  await type(page, '旅行の写真 #旅行 #カフェ');
  await expect(box).toContainText('ハッシュタグ: 2 / 30');
  await expect(box).toContainText('残り2,186 字');
  await page.getByLabel('媒体を選ぶ').selectOption('es-400');
  await type(page, 'あ'.repeat(200));
  await expect(box).toHaveClass(/st-under/);
  await expect(box).toContainText('360 字以上が目安');
  // すべての媒体の一覧から選ぶ
  await page.getByText('すべての媒体で確認する').click();
  await page.getByRole('button', { name: 'YouTube タイトル' }).click();
  await expect(page.getByLabel('媒体を選ぶ')).toHaveValue('youtube-title');
  await expect(page.locator('.preset-table tr.over')).toContainText(['X（旧Twitter）ポスト']);
});

test('文章チェック: 指摘の一覧とハイライト、クリックで該当箇所を選択', async ({ page }) => {
  await type(page, 'まず最初に説明します。朝早く起きれるので、私の友人の家の犬と散歩します。');
  await openTab(page, 'チェック');
  await expect(page.getByRole('tab', { name: /チェック/ }).locator('.tab-badge')).toHaveText('3');
  const items = page.locator('.issue');
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText('重複表現');
  await expect(items.nth(1)).toContainText('ら抜き言葉');
  await expect(items.nth(2)).toContainText('「の」の連続');
  // 本文の下敷きにハイライト
  await expect(page.locator('.backdrop mark[data-rule="redundant"]')).toHaveText('まず最初に');
  await expect(page.locator('.backdrop mark[data-rule="raNuki"]')).toHaveText('起きれ');
  // クリックで選択
  await items.nth(1).click();
  const selected = await editor(page).evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd));
  expect(selected).toBe('起きれ');
  await expect(page.locator('.backdrop mark.hl-active')).toHaveText('起きれ');
  // 直すと消える
  await type(page, '最初に説明します。朝早く起きられるので、友人の家の犬と散歩します。');
  await expect(page.locator('.ok-msg')).toBeVisible();
  await expect(page.locator('.backdrop mark')).toHaveCount(0);
});

test('チェック項目のオン・オフと、長すぎる文の上限・ハイライトの切り替え', async ({ page }) => {
  await type(page, `${'あ'.repeat(70)}。見れる。`);
  await openTab(page, 'チェック');
  await expect(page.locator('.issue')).toHaveCount(1);
  await page.getByLabel('文の長さの上限').selectOption('60');
  await expect(page.locator('.issue')).toHaveCount(2);
  await page.getByText(/チェックする項目/).click();
  await page.getByRole('checkbox', { name: /ら抜き言葉/ }).uncheck();
  await expect(page.locator('.issue')).toHaveCount(1);
  await page.getByText('本文にハイライト').click();
  await expect(page.locator('.backdrop mark')).toHaveCount(0);
  // 設定は保存される
  await page.reload();
  await openTab(page, 'チェック');
  await expect(page.locator('.issue')).toHaveCount(1);
  await expect(page.getByLabel('文の長さの上限')).toHaveValue('60');
});

test('整形と元に戻す・やり直す（全体・選択範囲）', async ({ page }) => {
  await type(page, 'ＡＢＣ　１２３、ﾃｽﾄ。');
  await openTab(page, '整形');
  await page.getByRole('button', { name: /^全角→半角/ }).click();
  await expect(editor(page)).toHaveValue('ABC 123、ﾃｽﾄ。');
  await expect(page.getByRole('status').filter({ hasText: '適用しました' })).toBeVisible();
  await page.getByRole('button', { name: /^半角カナ→全角/ }).click();
  await expect(editor(page)).toHaveValue('ABC 123、テスト。');
  await page.getByRole('button', { name: /^「、。」→「，．」/ }).click();
  await expect(editor(page)).toHaveValue('ABC 123，テスト．');
  await page.getByRole('button', { name: '↶ 元に戻す' }).click();
  await expect(editor(page)).toHaveValue('ABC 123、テスト。');
  await page.getByRole('button', { name: '↶ 元に戻す' }).click();
  await page.getByRole('button', { name: '↶ 元に戻す' }).click();
  await expect(editor(page)).toHaveValue('ＡＢＣ　１２３、ﾃｽﾄ。');
  await expect(page.getByRole('button', { name: '↶ 元に戻す' })).toBeDisabled();
  await page.getByRole('button', { name: '↷ やり直す' }).click();
  await expect(editor(page)).toHaveValue('ABC 123、ﾃｽﾄ。');
  // 選択範囲だけ
  await type(page, 'ひらがな ひらがな');
  await editor(page).evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(0, 4);
    el.dispatchEvent(new Event('select'));
  });
  await expect(page.getByText('選択している範囲だけに適用します。')).toBeVisible();
  await page.getByRole('button', { name: /^ひらがな→カタカナ/ }).click();
  await expect(editor(page)).toHaveValue('ヒラガナ ひらがな');
  // 改行の削除
  await type(page, '一行目\n二行目\nHello\nworld');
  await page.getByRole('button', { name: /^改行を削除/ }).click();
  await expect(editor(page)).toHaveValue('一行目二行目Hello world');
});

test('クリアしても元に戻せる', async ({ page }) => {
  await type(page, '大事な文章');
  await page.getByRole('button', { name: 'クリア' }).click();
  await expect(editor(page)).toHaveValue('');
  await page.locator('.editor-actions').getByRole('button', { name: '元に戻す' }).click();
  await expect(editor(page)).toHaveValue('大事な文章');
});

test('分析: 文字種の割合・漢字率・よく使う語（押すと本文をハイライト）', async ({ page }) => {
  await type(page, '文章チェックで文章を直す。文章は大事だ。チェックも大事。'.repeat(3));
  await openTab(page, '分析');
  await expect(page.locator('.kind-table')).toContainText('漢字');
  await expect(page.getByTestId('kanji-rate')).toContainText('漢字率');
  const first = page.locator('.rank-btn').first();
  await expect(first).toContainText('文章');
  await expect(first).toContainText('9 回');
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.backdrop mark.hl-word')).toHaveCount(9);
  await first.click();
  await expect(page.locator('.backdrop mark.hl-word')).toHaveCount(0);
});

test('原稿用紙: 枚数・ぶら下げ・1 字下げ・プレビュー', async ({ page }) => {
  await openTab(page, '原稿用紙');
  await type(page, `${'あ'.repeat(20)}。\n${'い'.repeat(400)}`);
  const r = page.getByTestId('genkou-result');
  await expect(r).toHaveText('1 枚と 1 行');
  await expect(page.locator('.genkou-panel, .genkou-summary')).toContainText('ぶら下げ 1 回');
  await expect(page.locator('.genkou-page')).toHaveCount(2);
  await expect(page.locator('.gc.hang').first()).toHaveText('あ。');
  await page.getByText('段落の頭を 1 字下げ').click();
  await expect(r).toHaveText('1 枚と 3 行');
  await page.getByLabel('用紙の種類').selectOption('10');
  await expect(r).toHaveText('2 枚と 3 行');
});

test('下書き: 自動保存・リロードで復元・複数の切り替え・削除', async ({ page }) => {
  await type(page, '志望動機の下書き\n本文です。');
  await expect(page.locator('.editor-note')).toContainText(/\d\d:\d\d 保存/);
  await page.reload();
  await expect(editor(page)).toHaveValue('志望動機の下書き\n本文です。');
  await expect(page.locator('#draft-select')).toContainText('志望動機の下書き');
  // 2 つ目
  await page.getByRole('button', { name: '＋ 新しい下書き' }).click();
  await expect(editor(page)).toHaveValue('');
  await type(page, '自己PR');
  await page.getByLabel('下書きのタイトル').fill('ガクチカ');
  await expect(page.locator('.draft-count')).toHaveText('2 / 5');
  await page.waitForTimeout(500);
  await page.reload();
  await expect(editor(page)).toHaveValue('自己PR');
  await expect(page.getByLabel('下書きのタイトル')).toHaveValue('ガクチカ');
  const opts = await page.locator('#draft-select option').allTextContents();
  expect(opts).toEqual(['ガクチカ（4 字）', '志望動機の下書き（13 字）']);
  await page.locator('#draft-select').selectOption({ label: '志望動機の下書き（13 字）' });
  await expect(editor(page)).toHaveValue('志望動機の下書き\n本文です。');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '下書きを削除' }).click();
  await expect(editor(page)).toHaveValue('自己PR');
  await expect(page.locator('#draft-select option')).toHaveCount(1);
});

test('無料版は下書き 5 つまで（6 つ目で Pro の案内）', async ({ page }) => {
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: '＋ 新しい下書き' }).click();
  await expect(page.locator('.draft-count')).toHaveText('5 / 5');
  await page.getByRole('button', { name: '＋ 新しい下書き' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('5 つまで');
  await expect(dlg.getByRole('link', { name: 'メールでお知らせを希望する' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
});

test('ファイルの読み込み（.txt Shift_JIS・.docx）とダウンロード', async ({ page }) => {
  // Shift_JIS の「あいう」
  await page.locator('input[type=file]').setInputFiles({ name: 'sjis.txt', mimeType: 'text/plain', buffer: Buffer.from([0x82, 0xa0, 0x82, 0xa2, 0x82, 0xa4]) });
  await expect(editor(page)).toHaveValue('あいう');
  await expect(page.getByLabel('下書きのタイトル')).toHaveValue('sjis');
  await expect(page.getByRole('status').filter({ hasText: '読み込みました' })).toBeVisible();
  // docx（中身があるので新しい下書きに）
  const { makeDocx } = await import('./docx.ts');
  await page.locator('input[type=file]').setInputFiles({ name: 'レポート.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: makeDocx(['第一段落です。', '第二段落です。']) });
  await expect(editor(page)).toHaveValue('第一段落です。\n第二段落です。');
  await expect(page.locator('.draft-count')).toHaveText('2 / 5');
  // 未対応形式
  await page.locator('input[type=file]').setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
  await expect(page.getByRole('status').filter({ hasText: '読み込めません' })).toBeVisible();
  // この実行環境のヘッドレス Chromium は日本語のダウンロード名を「download」にするため、ここでは英数字のタイトルで確かめる
  // （日本語名の作り方は単体テスト safeFileName で確認）
  await page.getByLabel('下書きのタイトル').fill('report: v1');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '.txt で保存' }).click();
  const d = await dl;
  expect(d.suggestedFilename()).toBe('report v1.txt');
  const { readFileSync } = await import('node:fs');
  expect(readFileSync((await d.path())!, 'utf8')).toBe('第一段落です。\n第二段落です。');
});

test('コピー', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await type(page, 'コピーする文章');
  await page.getByRole('button', { name: 'コピー', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'コピーしました（7 字）' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('コピーする文章');
});

test('ダークモード・文字サイズの切り替えが保存される', async ({ page }) => {
  await page.getByRole('button', { name: /表示テーマ/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /表示テーマ/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '文字の大きさ: 特大' }).click();
  const size = await editor(page).evaluate((el) => getComputedStyle(el).fontSize);
  expect(size).toBe('24px');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: '文字の大きさ: 特大' })).toHaveAttribute('aria-pressed', 'true');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(20, 22, 28)');
});

test('ショートカット: Alt+数字でタブ、Alt+Z で元に戻す、? で一覧', async ({ page }) => {
  await editor(page).click();
  await page.keyboard.press('Alt+5');
  await expect(page.getByRole('tab', { name: '分析' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Alt+1');
  await expect(page.getByRole('tab', { name: '数える' })).toHaveAttribute('aria-selected', 'true');
  await type(page, 'ＡＢ');
  await openTab(page, '整形');
  await page.getByRole('button', { name: /^全角→半角/ }).click();
  await expect(editor(page)).toHaveValue('AB');
  await page.keyboard.press('Alt+KeyZ');
  await expect(editor(page)).toHaveValue('ＡＢ');
  await page.keyboard.press('Control+s');
  await expect(page.getByRole('status').filter({ hasText: '保存しました' })).toBeVisible();
  await page.locator('h1').click();
  await page.keyboard.press('Shift+?');
  await expect(page.getByRole('dialog', { name: 'キーボード ショートカット' })).toBeVisible();
});

test('タブは矢印キーで移動できる', async ({ page }) => {
  await page.getByRole('tab', { name: '数える' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '目標・媒体' })).toBeFocused();
  await expect(page.getByRole('tab', { name: '目標・媒体' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: '原稿用紙' })).toHaveAttribute('aria-selected', 'true');
});
