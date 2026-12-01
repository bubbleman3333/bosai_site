import { expect, test, type Page } from '@playwright/test';
import { chip, input, openRecipes, output, pick, tab, watchExternal } from './helpers.ts';

const steps = (page: Page) => page.getByTestId('step');

test.describe('変換', () => {
  test('全角→半角: 種類ごとに選べる。半角→全角は濁点をまとめる', async ({ page }) => {
    await page.goto('./');
    await pick(page, '変換', 'hankaku');
    await input(page).fill('ＡＢ１\u3000（テスト）');
    await expect(output(page)).toHaveValue('AB1 (ﾃｽﾄ)');
    await steps(page).getByLabel('カタカナ').uncheck();
    await steps(page).getByLabel('スペース').uncheck();
    await expect(output(page)).toHaveValue('AB1\u3000(テスト)');
    await chip(page, 'zenkaku');
    await input(page).fill('ｶﾞｷﾞ ABC');
    await expect(output(page)).toHaveValue('ガギ\u3000ＡＢＣ');
  });

  test('ひらがな⇔カタカナ・大文字小文字・camelCase', async ({ page }) => {
    await page.goto('./');
    await input(page).fill('やまだ ﾀﾛｳ Hello');
    await pick(page, '変換', 'katakana');
    await expect(output(page)).toHaveValue('ヤマダ ﾀﾛｳ Hello');
    await chip(page, 'hiragana');
    await expect(output(page)).toHaveValue('やまだ たろう Hello');
    await chip(page, 'upper');
    await expect(output(page)).toHaveValue('やまだ ﾀﾛｳ HELLO');
    await chip(page, 'lower');
    await expect(output(page)).toHaveValue('やまだ ﾀﾛｳ hello');
    await input(page).fill('user_name');
    await chip(page, 'ident');
    await expect(output(page)).toHaveValue('userName');
    await steps(page).getByLabel('形').selectOption('kebab');
    await expect(output(page)).toHaveValue('user-name');
  });

  test('ローマ字（方式を選ぶ）・旧字体・漢数字・機種依存文字', async ({ page }) => {
    await page.goto('./');
    await input(page).fill('しんばし とうきょう');
    await pick(page, '変換', 'romaji');
    await expect(output(page)).toHaveValue('Shinbashi Toukyou');
    await steps(page).getByLabel('方式').selectOption('passport');
    await steps(page).getByLabel('大文字').selectOption('upper');
    await expect(output(page)).toHaveValue('SHIMBASHI TOKYO');
    await steps(page).getByLabel('方式').selectOption('kunrei');
    await steps(page).getByLabel('長音').selectOption('macron');
    await steps(page).getByLabel('大文字').selectOption('lower');
    await expect(output(page)).toHaveValue('sinbasi tōkyō');
    await input(page).fill('shimbun ra-men');
    await chip(page, 'kana');
    await expect(output(page)).toHaveValue('しんぶん らーめん');
    await input(page).fill('舊字體の國');
    await chip(page, 'shinjitai');
    await expect(output(page)).toHaveValue('旧字体の国');
    await input(page).fill('令和八年十二月一日');
    await chip(page, 'kansuji2num');
    await expect(output(page)).toHaveValue('令和8年12月1日');
    await input(page).fill('2026年');
    await chip(page, 'num2kansuji');
    await expect(output(page)).toHaveValue('二千二十六年');
    await input(page).fill('①㈱');
    await chip(page, 'normalize');
    await expect(output(page)).toHaveValue('1(株)');
  });
});

test.describe('整形', () => {
  test('改行・空白・空行・重複・並べ替え・番号・つなぐ', async ({ page }) => {
    await page.goto('./');
    await input(page).fill('この文は\n途中で\n改行。\n\n次の段落');
    await pick(page, '整形', 'join-para');
    await expect(output(page)).toHaveValue('この文は途中で改行。\n\n次の段落');
    await chip(page, 'rm-newlines');
    await expect(output(page)).toHaveValue('この文は途中で改行。次の段落');
    await input(page).fill('\u3000山田\u3000太郎\u3000\n  a  b ');
    await chip(page, 'spaces');
    await expect(output(page)).toHaveValue('山田太郎\nab');
    await steps(page).getByLabel('どこを').selectOption('edges');
    await expect(output(page)).toHaveValue('山田\u3000太郎\na  b');
    await input(page).fill('b\n\n\na\nb\nc');
    await chip(page, 'empty-lines');
    await expect(output(page)).toHaveValue('b\na\nb\nc');
    await chip(page, 'dedupe');
    await expect(output(page)).toHaveValue('b\n\na\nc');
    await expect(steps(page)).toContainText('2 行を削除しました');
    await input(page).fill('さくら\nアイス\n10\n9');
    await chip(page, 'sort');
    await expect(output(page)).toHaveValue('9\n10\nアイス\nさくら');
    await steps(page).getByLabel('順番').selectOption('reverse');
    await expect(output(page)).toHaveValue('9\n10\nアイス\nさくら');
    await steps(page).getByLabel('順番').selectOption('shuffle');
    await expect.poll(async () => (await output(page).inputValue()).split('\n').sort().join(',')).toBe('10,9,さくら,アイス');
    await input(page).fill('a\nb');
    await chip(page, 'number');
    await expect(output(page)).toHaveValue('1. a\n2. b');
    await steps(page).getByLabel('形（{n} が番号）').fill('第{n}条 ');
    await expect(output(page)).toHaveValue('第1条 a\n第2条 b');
    await chip(page, 'affix');
    await steps(page).getByRole('textbox', { name: '行末' }).fill('。');
    await expect(output(page)).toHaveValue('・a。\n・b。');
    await chip(page, 'join-lines');
    await expect(output(page)).toHaveValue('a、b');
  });
});

test.describe('置換', () => {
  test('複数ルール・正規表現・危ない正規表現は止める・ルールの保存と読みこみ', async ({ page }) => {
    await page.goto('ikkatsu-chikan/');
    await input(page).fill('(株)山田 ご確認下さい 2026-12-01');
    await expect(output(page)).toHaveValue('株式会社山田 ご確認ください 2026-12-01');
    await expect(page.getByTestId('rule').first()).toContainText('1 か所');
    await page.getByRole('button', { name: '＋ ルールを追加' }).click();
    const r3 = page.getByTestId('rule').nth(2);
    await page.getByLabel('ルール 3 の検索する文字').fill('(\\d{4})-(\\d{2})-(\\d{2})');
    await page.getByLabel('ルール 3 の置換後の文字').fill('$1年$2月$3日');
    await expect(output(page)).toHaveValue('株式会社山田 ご確認ください 2026-12-01');
    await r3.getByRole('checkbox', { name: '正規表現' }).check();
    await expect(output(page)).toHaveValue('株式会社山田 ご確認ください 2026年12月01日');
    // 危ない書き方は実行しない
    await page.getByLabel('ルール 3 の検索する文字').fill('(\\d+)+$');
    await expect(page.getByTestId('rule-error')).toContainText('実行しません');
    await expect(output(page)).toHaveValue('株式会社山田 ご確認ください 2026-12-01');
    // 書き間違い
    await page.getByLabel('ルール 3 の検索する文字').fill('[');
    await expect(page.getByTestId('rule-error')).toContainText('正しくありません');
    await r3.getByRole('button', { name: 'ルール 3 を削除' }).click();
    // ルールの保存
    await page.getByText('CSV から作る・ルールを保存').click();
    await page.getByLabel('「検索,置換」を 1 行ずつ（タブ区切りも可）').fill('山田,佐藤');
    await page.getByRole('button', { name: 'ルールに足す' }).click();
    await expect(output(page)).toHaveValue('株式会社佐藤 ご確認ください 2026-12-01');
    await page.getByLabel('ルールの名前').fill('社内ルール');
    await page.getByRole('button', { name: 'ルールを保存' }).click();
    await page.getByRole('button', { name: 'ルールを全部消す' }).click();
    await expect(output(page)).toHaveValue('(株)山田 ご確認下さい 2026-12-01');
    await page.reload();
    await page.getByText('CSV から作る・ルールを保存').click();
    await page.getByRole('list', { name: '保存したルール' }).getByRole('button', { name: '読みこむ' }).click();
    await expect(output(page)).toHaveValue('株式会社佐藤 ご確認ください 2026-12-01');
  });

  test('\\n で改行に置換・HTML タグの削除', async ({ page }) => {
    await page.goto('./');
    await input(page).fill('a、b');
    await pick(page, '置換', 'replace');
    await page.getByRole('button', { name: 'ルールを全部消す' }).click();
    await page.getByRole('button', { name: '＋ ルールを追加' }).click();
    await page.getByLabel('ルール 1 の検索する文字').fill('、');
    await page.getByLabel('ルール 1 の置換後の文字').fill('\\n');
    await expect(output(page)).toHaveValue('a\nb');
    await input(page).fill('<p>こんにちは<br>世界 &amp;</p>');
    await chip(page, 'strip-tags');
    await expect(output(page)).toHaveValue('こんにちは\n世界 &');
  });
});

test.describe('エンコード・文字化け', () => {
  test('URL・Base64・HTML・Unicode・バイト列（Shift_JIS）', async ({ page }) => {
    await page.goto('./');
    await input(page).fill('東京 ラーメン');
    await pick(page, 'エンコード', 'url-enc');
    await expect(output(page)).toHaveValue('%E6%9D%B1%E4%BA%AC%20%E3%83%A9%E3%83%BC%E3%83%A1%E3%83%B3');
    await page.getByRole('button', { name: '結果を入力へ' }).click();
    await chip(page, 'url-dec');
    await expect(output(page)).toHaveValue('東京 ラーメン');
    await input(page).fill('こんにちは😀');
    await chip(page, 'b64-enc');
    await expect(output(page)).toHaveValue('44GT44KT44Gr44Gh44Gv8J+YgA==');
    await page.getByRole('button', { name: '結果を入力へ' }).click();
    await chip(page, 'b64-dec');
    await expect(output(page)).toHaveValue('こんにちは😀');
    await input(page).fill('<a>&');
    await chip(page, 'html-esc');
    await expect(output(page)).toHaveValue('&lt;a&gt;&amp;');
    await input(page).fill('あ😀');
    await chip(page, 'uni-esc');
    await expect(output(page)).toHaveValue('\\u3042\\uD83D\\uDE00');
    await page.getByRole('button', { name: '結果を入力へ' }).click();
    await chip(page, 'uni-unesc');
    await expect(output(page)).toHaveValue('あ😀');
    await input(page).fill('あ漢😀');
    await chip(page, 'bytes');
    await expect(output(page)).toHaveValue('E3 81 82 E6 BC A2 F0 9F 98 80');
    await steps(page).getByLabel('文字コード').selectOption('shift_jis');
    await expect(output(page)).toHaveValue('82 A0 8A BF 3F');
    await expect(steps(page)).toContainText('1 文字はこの文字コードで表せない');
    await input(page).fill('82 A0');
    await chip(page, 'bytes-dec');
    await steps(page).getByLabel('文字コード').selectOption('shift_jis');
    await expect(output(page)).toHaveValue('あ');
  });

  test('文字化けを直す: 自動推定と候補', async ({ page }) => {
    await page.goto('mojibake/');
    await input(page).fill('縺薙ｓ縺ｫ縺｡縺ｯ');
    await expect(output(page)).toHaveValue('こんにちは');
    await expect(steps(page)).toContainText('推定: UTF-8 を Shift_JIS で読んだもの');
    await input(page).fill('‚±‚ñ‚É‚¿‚Í');
    await expect(output(page)).toHaveValue('こんにちは');
    const cand = page.getByTestId('cand').first();
    await expect(cand).toContainText('Shift_JIS を Latin-1');
    await cand.getByRole('button', { name: '入力にする' }).click();
    await expect(input(page)).toHaveValue('こんにちは');
  });
});

test.describe('便利機能', () => {
  test('レシピ: 組み合わせて順に適用・並べかえ・保存して使う・URL で共有（文章は入らない）', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await input(page).fill('ＡＢＣ\n\u3000ａｂｃ\u3000\nＡＢＣ');
    await page.getByLabel('組み合わせる（レシピ）').check();
    await steps(page).getByRole('button', { name: /はずす/ }).click();
    await pick(page, '変換', 'hankaku');
    await chip(page, 'upper');
    await pick(page, '整形', 'spaces');
    await chip(page, 'dedupe');
    await expect(steps(page)).toHaveCount(4);
    await expect(output(page)).toHaveValue('ABC');
    // 並べかえ: 大文字にするのを最後へ
    await page.getByRole('button', { name: '大文字に を下へ' }).click();
    await page.getByRole('button', { name: '大文字に を下へ' }).click();
    await expect(steps(page).nth(3)).toHaveAttribute('data-op', 'upper');
    await expect(output(page)).toHaveValue('ABC\nABC');
    await openRecipes(page);
    await page.getByLabel('レシピの名前').fill('そろえる');
    await page.getByRole('button', { name: 'レシピとして保存' }).click();
    await expect(page.getByTestId('recipes')).toContainText('全角→半角 → 空白を削除 → 重複行を削除 → 大文字に');
    // URL で共有
    await page.getByRole('button', { name: 'レシピの URL をコピー' }).click();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(url).toMatch(/#recipe=[A-Za-z0-9_-]+$/);
    expect(decodeURIComponent(url)).not.toContain('ＡＢＣ');
    // 別の変換にしてから、保存したレシピを使う
    await page.getByLabel('組み合わせる（レシピ）').uncheck();
    await pick(page, '変換', 'katakana');
    await expect(steps(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'レシピ「そろえる」を使う' }).click();
    await expect(steps(page)).toHaveCount(4);
    await expect(output(page)).toHaveValue('ABC\nABC');
    // 共有 URL を新しいページで開く
    const p2 = await context.newPage();
    await p2.goto(url.replace(/^https?:\/\/[^/]+/, 'http://localhost:4213'));
    await expect(p2.getByTestId('step')).toHaveCount(4);
    await expect(p2.getByTestId('toast')).toContainText('共有されたレシピ');
  });

  test('差分: 変わった文字に印がつく・空白や改行の変化も見える', async ({ page }) => {
    await page.goto('./');
    await pick(page, '変換', 'hankaku');
    await input(page).fill('今日はＡ\u3000晴れ');
    await page.getByRole('button', { name: '差分' }).click();
    const diff = page.getByTestId('diff');
    await expect(diff.locator('del')).toHaveText(['Ａ□']);
    await expect(diff.locator('ins')).toHaveText(['A·']);
    await expect(page.getByTestId('diff-stats')).toContainText('削除 2 文字');
    await page.keyboard.press('Alt+D');
    await expect(output(page)).toBeVisible();
  });

  test('元に戻す・やり直す・結果を入力へ（Ctrl+Enter）・コピー（Alt+C）', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await pick(page, '変換', 'hankaku');
    await input(page).fill('ＡＢＣ');
    await input(page).press('Control+Enter');
    await expect(input(page)).toHaveValue('ABC');
    await chip(page, 'lower');
    await page.getByRole('button', { name: '結果を入力へ' }).click();
    await expect(input(page)).toHaveValue('abc');
    await page.getByRole('button', { name: '元に戻す' }).click();
    await expect(input(page)).toHaveValue('ABC');
    await page.keyboard.press('Alt+Z');
    await expect(input(page)).toHaveValue('ＡＢＣ');
    await page.keyboard.press('Alt+Y');
    await expect(input(page)).toHaveValue('ABC');
    await page.getByTestId('copy').click();
    await expect(page.getByTestId('toast')).toHaveText('結果をコピーしました');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('abc');
    await input(page).fill('ＸＹ');
    await page.keyboard.press('Alt+C');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('ｘｙ');
  });

  test('ファイル: Shift_JIS を自動で読み、Shift_JIS・CRLF で保存できる', async ({ page }) => {
    await page.goto('./');
    await pick(page, '変換', 'hankaku');
    // 「ＡＢＣ\r\nあ」を Shift_JIS で
    const sjis = Buffer.from([0x82, 0x60, 0x82, 0x61, 0x82, 0x62, 0x0d, 0x0a, 0x82, 0xa0]);
    await page.getByTestId('file-input').setInputFiles({ name: 'data.csv', mimeType: 'text/csv', buffer: sjis });
    await expect(input(page)).toHaveValue('ＡＢＣ\nあ');
    await expect(page.getByTestId('file-info')).toContainText('data.csv（Shift_JIS・改行 CRLF）');
    await expect(output(page)).toHaveValue('ABC\nあ');
    await expect(page.getByLabel('保存の文字コード')).toHaveValue('shift_jis');
    await expect(page.getByLabel('改行', { exact: true })).toHaveValue('crlf');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ファイルに保存' }).click()]);
    expect(dl.suggestedFilename()).toBe('data-kawaru.csv');
    const buf = await (await import('node:fs/promises')).readFile((await dl.path())!);
    expect(Array.from(buf)).toEqual([0x41, 0x42, 0x43, 0x0d, 0x0a, 0x82, 0xa0]);
    // 文字コードを変えて読み直す
    await page.getByLabel('文字コードを変えて読み直す').selectOption('utf-8');
    await expect(page.getByTestId('file-info')).toContainText('読めない部分があります');
    // UTF-8（BOM）も読める
    await page.getByTestId('file-input').setInputFiles({ name: 'u.txt', mimeType: 'text/plain', buffer: Buffer.from('\ufeffＡ\n', 'utf8') });
    await expect(input(page)).toHaveValue('Ａ\n');
    await expect(page.getByTestId('file-info')).toContainText('UTF-8・BOM 付き');
  });

  test('キーボード: タブの矢印キー・Alt+数字・? で一覧', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('tab', { name: '変換' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: '整形' })).toBeFocused();
    await expect(page.getByRole('tab', { name: '整形' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+4');
    await expect(page.getByRole('tab', { name: 'エンコード' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+R');
    await expect(page.getByLabel('組み合わせる（レシピ）')).toBeChecked();
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
    await page.getByRole('button', { name: '閉じる' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    // 入力中の ? は文字として入る
    await input(page).fill('');
    await input(page).press('?');
    await expect(input(page)).toHaveValue('?');
  });

  test('ダークモード・入力の保存（オフにすると消える）・最後の変換を覚える', async ({ page }) => {
    await page.goto('./');
    await pick(page, '整形', 'sort');
    await input(page).fill('b\na');
    await page.getByText('設定', { exact: true }).click();
    await page.getByLabel('テーマ').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(19, 22, 29)');
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(input(page)).toHaveValue('b\na');
    await expect(steps(page)).toHaveAttribute('data-op', 'sort');
    await expect(output(page)).toHaveValue('a\nb');
    await page.getByText('設定', { exact: true }).click();
    await page.getByLabel(/入力内容を端末に保存する/).uncheck();
    await page.reload();
    await expect(input(page)).toHaveValue('');
  });

  test('長い文章（10 万行）でも固まらない', async ({ page }) => {
    await page.goto('chouhuku-sakujo/');
    const big = Array.from({ length: 100_000 }, (_, i) => `行 ${i % 5000}`).join('\n');
    // 大きな文字列はキー入力をまねずに一度で入れる
    await input(page).evaluate((el, v) => {
      (el as HTMLTextAreaElement).value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, big);
    await expect(page.getByTestId('out-count')).toContainText('5,000 行', { timeout: 15_000 });
  });
});

test('入力した文章は外部に送信しない（全機能を使っても外部への通信 0 件）', async ({ page, context }) => {
  test.setTimeout(90_000);
  const ext: string[] = [];
  watchExternal(context, ext);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  const secret = '社外秘の文章 ＡＢＣ 縺薙ｓ縺ｫ縺｡縺ｯ https://example.com/?q=秘密';
  await input(page).fill(secret);
  await page.getByLabel('組み合わせる（レシピ）').check();
  for (const t of ['変換', '整形', '置換', 'エンコード', '文字化け']) {
    await tab(page, t);
    const n = await page.locator('#ops-panel .chip').count();
    for (let i = 0; i < n; i++) await page.locator('#ops-panel .chip').nth(i).click();
  }
  await page.getByRole('button', { name: '差分' }).click();
  await page.getByTestId('copy').click();
  await page.getByRole('button', { name: '結果を入力へ' }).click();
  await openRecipes(page);
  await page.getByLabel('レシピの名前').fill('全部');
  await page.getByRole('button', { name: 'レシピとして保存' }).click();
  await page.getByRole('button', { name: 'レシピの URL をコピー' }).click();
  await page.getByTestId('file-input').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from(secret) });
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ファイルに保存' }).click()]);
  for (const p of ['zenkaku-hankaku/', 'mojibake/', 'terms/']) await page.goto(p);
  expect(ext).toEqual([]);
  // 広告は既定でオフ（枠も出ない）
  await page.goto('./');
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
