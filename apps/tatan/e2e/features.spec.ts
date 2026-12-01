import { expect, test } from '@playwright/test';
import { box, open, tab, typeLine } from './helpers.ts';

test('1 分測定: キーボードだけで最後まで。結果・段位・記録が保存される', async ({ page }) => {
  await open(page);
  // スペースでスタート（選ぶ画面の本文にフォーカス）
  await page.locator('.hero h1').click();
  await page.keyboard.press(' ');
  await expect(box(page)).toBeVisible();
  await expect(page.getByTestId('remaining')).toHaveText('1:00');
  await expect(page.getByText('キーを打つと始まります')).toBeVisible();
  let typed = 0;
  for (let i = 0; i < 3; i++) typed += (await typeLine(page)).length;
  await page.clock.runFor(30_000);
  await expect(page.getByTestId('remaining')).toHaveText(/^0:(2|3)\d$/);
  typed += (await typeLine(page)).length;
  await page.clock.runFor(31_000);
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.getByTestId('r-correct')).toHaveText(String(typed));
  await expect(page.getByTestId('r-kpm')).toHaveText(String(typed));
  await expect(page.getByTestId('r-wpm')).toHaveText(String(Math.round(typed / 5)));
  await expect(page.getByTestId('r-acc')).toHaveText('100');
  await expect(page.getByTestId('r-miss')).toHaveText('0');
  await expect(page.getByTestId('r-rank')).toContainText('Lv.');
  await expect(page.getByTestId('compare')).toContainText('はじめての記録');
  await expect(page.locator('.new-badges')).toContainText('はじめの一打');
  await expect(page.getByTestId('st-streak')).toHaveText('1 日');
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('tatan:v1:history') ?? '[]'));
  expect(hist).toHaveLength(1);
  expect(hist[0]).toMatchObject({ course: 'test-60-ja', mode: 'test', ms: 60000, correct: typed, miss: 0 });
  // もう一度（Enter）
  await page.keyboard.press('Enter');
  await expect(box(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /1 分測定をスタート/ })).toBeVisible();
});

test('ミスの扱い: 進まずにミスを数え、正しいキーで続けられる。正確さと苦手キーに出る', async ({ page }) => {
  await open(page, 'kotowaza/');
  await page.getByRole('button', { name: /ことわざ/ }).click();
  const rest = (await box(page).getAttribute('data-rest'))!;
  const wrong = rest[0] === 'q' ? 'z' : 'q';
  await page.keyboard.press(wrong);
  await expect(page.getByTestId('miss')).toHaveText('1');
  await expect(box(page)).toHaveAttribute('data-rest', rest);
  await expect(box(page)).toHaveClass(/is-miss/);
  await page.keyboard.type(rest.slice(0, 1));
  await expect(box(page)).not.toHaveClass(/is-miss/);
  await expect(box(page)).toHaveAttribute('data-rest', rest.slice(1));
  await page.keyboard.type(rest.slice(1));
  for (let i = 1; i < 10; i++) await typeLine(page);
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.getByTestId('r-miss')).toHaveText('1');
  await expect(page.getByTestId('r-acc')).not.toHaveText('100');
  await expect(page.locator('.miss-keys')).toContainText(rest[0].toUpperCase());
});

test('ローマ字: shi・nn など自分の打ち方で打て、ガイドがその打ち方に変わる', async ({ page }) => {
  await open(page, 'jibun-no-bunsho/');
  await page.getByLabel(/練習する文章/).fill('しんかんせん\nしかく\nきって');
  await expect(page.getByText('使える行: 3')).toBeVisible();
  await page.getByRole('button', { name: 'この文章で練習' }).click();
  await expect(box(page)).toHaveAttribute('data-rest', 'sinkansenn');
  await page.keyboard.type('sh');
  await expect(box(page)).toHaveAttribute('data-rest', 'inkansenn');
  await expect(page.locator('.type-romaji')).toContainText('shinkansenn');
  await page.keyboard.type('inkansen');
  await expect(page.getByTestId('miss')).toHaveText('0');
  await page.keyboard.type('n');
  // 覚えた打ち方（shi）が次の行のガイドに使われる
  await expect(box(page)).toHaveAttribute('data-rest', 'shikaku');
  await page.keyboard.type('cikaku');
  await expect(box(page)).toHaveAttribute('data-rest', 'kitte');
  await page.keyboard.type('kixtute');
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.getByTestId('r-miss')).toHaveText('0');
});

test('自分の文章: 漢字は「文｜よみ」で。よみのない漢字の行は飛ばす', async ({ page }) => {
  await open(page);
  await tab(page, '自分の文章');
  await page.getByLabel(/練習する文章/).fill('今日は晴れ｜きょうははれ\n漢字だけ');
  await expect(page.getByText(/飛ばす行: 1/)).toBeVisible();
  await page.getByRole('button', { name: 'この文章で練習' }).click();
  await expect(page.locator('.type-text')).toHaveText('今日は晴れ');
  await expect(page.locator('.type-kana')).toHaveText('きょうははれ');
});

test('記録: 保存して再読み込みしても残る。グラフ・ヒートマップ・バッジ・履歴・消去', async ({ page }) => {
  await open(page, 'home-position/');
  await page.getByRole('button', { name: /^ホームポジション/ }).click();
  await page.keyboard.press('q');
  for (let i = 0; i < 10; i++) await typeLine(page);
  await expect(page.locator('.result')).toBeVisible();
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await tab(page, '記録');
  await expect(page.getByTestId('history').locator('tbody tr')).toHaveCount(1);
  await expect(page.getByTestId('history')).toContainText('ホームポジション');
  await expect(page.locator('figure.chart')).toHaveCount(2);
  await expect(page.locator('[data-badge="home"]')).toHaveClass(/is-on/);
  await expect(page.locator('[data-badge="first"]')).toContainText('獲得済み');
  await expect(page.getByTestId('g-streak')).toHaveText('1 日');
  await expect(page.locator('.kb-heat .kc.is-heat').first()).toBeVisible();
  const keys = await page.evaluate(() => JSON.parse(localStorage.getItem('tatan:v1:keys') ?? '{}'));
  expect(Object.values(keys).reduce((a: number, [, m]: any) => a + m, 0)).toBe(1);
  // 書き出し
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /記録を書き出す/ }).click();
  expect((await dl).suggestedFilename()).toMatch(/^tatan-records-\d{4}-\d{2}-\d{2}\.json$/);
  // 消去
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '記録をすべて消す' }).click();
  await expect(page.getByText('まだ記録がありません')).toBeVisible();
});

test('連続日数: 前日まで続いた記録があると、今日の練習で伸びる', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('init')) return;
    sessionStorage.setItem('init', '1');
    localStorage.setItem('tatan:v1:daily', JSON.stringify({ '2026-11-29': 60000, '2026-11-30': 60000 }));
  });
  await open(page);
  await expect(page.getByTestId('st-streak')).toHaveText('2 日');
  await tab(page, '文章');
  await page.getByRole('button', { name: /子ども向け/ }).click();
  for (let i = 0; i < 12; i++) await typeLine(page);
  await expect(page.locator('.result')).toBeVisible();
  await expect(page.getByTestId('st-streak')).toHaveText('3 日');
  await expect(page.locator('.new-badges')).toContainText('三日つづいた');
});

test('共有: X の投稿画面への文面、画像の保存、文面のコピー', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, 'eigo/');
  await page.getByRole('button', { name: /英単語/ }).click();
  for (let i = 0; i < 10; i++) await typeLine(page);
  await expect(page.locator('.result')).toBeVisible();
  const text = await page.getByTestId('share-text').textContent();
  expect(text).toMatch(/タイピング練習「英単語」で KPM \d+・WPM \d+・正確さ 100%。段位は Lv\.\d+「.+」/);
  const href = await page.getByTestId('share-x').getAttribute('href');
  expect(href).toMatch(/^https:\/\/x\.com\/intent\/post\?text=/);
  const u = new URL(href!);
  expect(u.searchParams.get('text')).toBe(text);
  expect(u.searchParams.get('url')).toBe('http://localhost:4211/bosai_site/tatan/eigo/');
  await expect(page.getByTestId('share-x')).toHaveAttribute('target', '_blank');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '画像を保存' }).click();
  const d = await dl;
  expect(d.suggestedFilename()).toBe('tatan-20261201.png');
  const buf = await (await import('node:fs/promises')).readFile((await d.path())!);
  expect(buf.subarray(1, 4).toString()).toBe('PNG');
  await page.getByRole('button', { name: '文面をコピー' }).click();
  await expect(page.locator('.share-status')).toHaveText('文面をコピーしました');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(text!);
});

test('英語は大文字小文字を区別、テンキーのコースはテンキーを表示', async ({ page }) => {
  await open(page);
  await tab(page, '英語');
  await page.getByRole('button', { name: /英語の短い文/ }).click();
  const rest = (await box(page).getAttribute('data-rest'))!;
  expect(rest[0]).toMatch(/[A-Z]/);
  await page.keyboard.press(rest[0].toLowerCase());
  await expect(page.getByTestId('miss')).toHaveText('1');
  await page.keyboard.type(rest[0]);
  await expect(page.getByTestId('miss')).toHaveText('1');
  await expect(page.locator('.finger-hint')).toBeVisible();
  await page.keyboard.press('Escape');
  await tab(page, '文章');
  await page.getByRole('button', { name: /数字・テンキー/ }).click();
  await expect(page.locator('.kb-ten')).toBeVisible();
  await expect(page.locator('.kb-ten .kc.is-next')).toHaveCount(1);
});

test('次に押すキーと指の案内・Shift の強調', async ({ page }) => {
  await open(page, 'kigou/');
  await page.getByRole('button', { name: /プログラミング記号/ }).click();
  const rest = (await box(page).getAttribute('data-rest'))!;
  await expect(page.getByTestId('next-key')).toHaveText(rest[0]);
  await expect(page.locator('.finger-text')).toContainText('で');
  await expect(page.locator('.kb .kc.is-next').first()).toBeVisible();
});

test('日本語入力がオンのときは案内を出す', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /1 分測定をスタート/ }).click();
  await page.locator('.type-input').dispatchEvent('keydown', { key: 'Process', keyCode: 229 });
  await expect(page.getByRole('alert')).toContainText('半角英数');
});

test('設定: 効果音・文字の大きさ・ダークモード・ローマ字ガイド・配列が保存される', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /設定/ }).click();
  const dlg = page.getByRole('dialog', { name: '設定' });
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/効果音/).uncheck();
  await dlg.getByLabel('特大').check();
  await dlg.getByLabel('ダーク').check();
  await dlg.getByLabel('US（英語）').check();
  await dlg.getByLabel('ローマ字ガイドを表示').uncheck();
  await dlg.getByRole('button', { name: '閉じる' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-font', 'xl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-font', 'xl');
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('tatan:v1:settings')!));
  expect(s).toMatchObject({ sound: false, fontSize: 'xl', theme: 'dark', layout: 'us', showRomaji: false });
  await tab(page, '文章');
  await page.getByRole('button', { name: /ことわざ/ }).click();
  await expect(page.locator('.type-romaji')).toHaveCount(0);
  await expect(page.locator('.kb-us')).toBeVisible();
});

test('今日の目標を変えられる', async ({ page }) => {
  await open(page);
  await tab(page, '記録');
  await page.getByRole('combobox', { name: /目標/ }).selectOption('10');
  await expect(page.locator('.status')).toContainText('0/10 分');
});

test('タブはキーボード（←→）で切り替えられる', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: '測定' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '練習' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: '練習' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: '記録' })).toHaveAttribute('aria-selected', 'true');
});

test('スマホ（タッチだけの端末）では「パソコンで使うと練習できます」の案内', async ({ page }, info) => {
  await open(page);
  const notice = page.getByTestId('mobile-notice');
  if (info.project.name !== 'mobile') {
    await expect(notice).toHaveCount(0);
    return;
  }
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('パソコンで使うと練習できます');
  await expect(notice.getByRole('link', { name: 'メールで自分に送る' })).toHaveAttribute('href', /^mailto:\?subject=/);
  await notice.getByRole('button', { name: 'キーボードをつないで使う' }).click();
  await expect(notice).toHaveCount(0);
});
