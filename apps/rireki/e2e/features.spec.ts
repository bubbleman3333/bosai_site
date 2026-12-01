import { expect, test } from '@playwright/test';
import { NOW, field, fillBasic, samplePng, stored, tab, watchExternal } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test('入力するとプレビューに反映され、再読み込みしても残る。外部への通信は 0 件', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.goto('./');
  await fillBasic(page);
  const pv = page.getByTestId('preview');
  const sheet1 = page.locator('#app .sheet[data-sheet="1"]');
  await expect(sheet1.locator('.name-val')).toHaveText('山田 花子');
  await expect(sheet1).toContainText('平成13年 3月 15日生');
  await expect(sheet1).toContainText('（満 25 歳）');
  await expect(sheet1).toContainText('令和8年12月11日現在');
  await expect(sheet1.locator('.addr').first()).toContainText('東京都千代田区千代田 1-1');
  // 職歴なし → 「なし」「以上」
  await expect(sheet1.locator('.h-t.al-right')).toHaveText('以上');
  await expect(sheet1).toContainText('なし');
  // 学歴の行（和暦で入力 → 西暦で持つ）
  await page.getByTestId('add-edu').click();
  await field(page, 'edu.0.y').fill('H28');
  await field(page, 'edu.0.m').selectOption('3');
  await field(page, 'edu.0').fill('千代田区立千代田中学校 卒業');
  await expect(sheet1.locator('.h-row').nth(2)).toContainText('平成28');
  await expect(sheet1.locator('.h-row').nth(2)).toContainText('千代田区立千代田中学校 卒業');
  // 西暦に切り替え
  await page.getByTestId('era').getByRole('radio', { name: '西暦' }).check();
  await expect(sheet1.locator('.h-row').nth(2)).toContainText('2016');
  await expect(sheet1).toContainText('2026年12月11日現在');
  // Enter で行が増える
  await field(page, 'edu.0').press('Enter');
  await expect(field(page, 'edu.1')).toBeFocused();
  const s = await stored(page);
  expect(s.drafts[0].name).toBe('山田 花子');
  expect(s.drafts[0].edu[0]).toEqual({ y: 2016, m: 3, text: '千代田区立千代田中学校 卒業' });
  await page.reload();
  await expect(field(page, 'name')).toHaveValue('山田 花子');
  await expect(page.getByTestId('save-state')).toBeVisible();
  expect(ext).toEqual([]);
  await expect(pv).toBeAttached();
});

test('様式（厚生労働省・JIS）と用紙（A4・B5）の切り替え', async ({ page }) => {
  await page.goto('./');
  const sheets = page.locator('#app .sheets');
  await expect(sheets).toHaveAttribute('data-format', 'mhlw');
  await expect(page.locator('#app .sheet[data-sheet="1"] .gender .lbl')).toHaveText('※性別');
  await expect(page.locator('#app .foot-note')).toContainText('記載は任意');
  await expect(page.locator('#app .side')).toHaveCount(0);
  await page.getByTestId('format').getByRole('radio', { name: 'JIS 規格の様式' }).check();
  await expect(sheets).toHaveAttribute('data-format', 'jis');
  await expect(page.getByTestId('jis-extra')).toBeVisible();
  await field(page, 'commute').fill('1 時間 10 分');
  await expect(page.locator('#app .side')).toContainText('約 1 時間 10 分');
  await expect(page.locator('#app .sheet[data-sheet="1"] .gender')).toContainText('男・女');
  await page.getByTestId('paper').getByRole('radio', { name: 'B5' }).check();
  await expect(sheets).toHaveAttribute('data-paper', 'B5');
});

test('学歴の早見表: 早生まれを判定し、選んだ行を学歴欄に入れる（浪人 1 年）', async ({ page }) => {
  await page.goto('./');
  await tab(page, '学歴の早見表');
  await field(page, 'hayami-birth').fill('2001-03-15');
  await expect(page.getByTestId('hayami-note')).toContainText('早生まれ');
  await field(page, 'hayami-ronin').selectOption('1');
  const t = page.getByTestId('hayami-table');
  await expect(t.locator('tr[data-ev="high-out"]')).toContainText('2019年3月');
  await expect(t.locator('tr[data-ev="high-out"]')).toContainText('平成31年3月');
  await expect(t.locator('tr[data-ev="college-in"]')).toContainText('2020年4月');
  await expect(t.locator('tr[data-ev="college-out"]')).toContainText('令和6年3月');
  await page.getByTestId('hayami-insert').click();
  await expect(page.getByRole('tab', { name: '履歴書', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(field(page, 'edu.0')).toHaveValue('【　】市立【　】中学校 卒業');
  await expect(field(page, 'edu.0.y')).toHaveValue('2016');
  await expect(field(page, 'edu.4')).toHaveValue(/大学.*卒業/);
  await expect(field(page, 'edu.4.y')).toHaveValue('2024');
  // 【　】が残っているとチェックで知らせる
  await page.getByTestId('open-checks').click();
  await expect(page.locator('[data-issue="placeholder-edu.0"]')).toBeVisible();
  await page.locator('[data-issue="placeholder-edu.0"] button').click();
  await expect(field(page, 'edu.0')).toBeFocused();
});

test('文例: 状況でしぼって志望動機に入れる・すでに文があれば置き換えか追加を選ぶ', async ({ page }) => {
  await page.goto('./');
  await tab(page, '文例');
  await page.locator('[data-tag="arubaito"]').click();
  const cards = page.locator('.ex-card');
  expect(await cards.count()).toBeGreaterThanOrEqual(2);
  await cards.first().getByRole('button', { name: /志望動機の欄に入れる/ }).click();
  await expect(page.getByTestId('toast')).toContainText('入れました');
  await page.locator('[data-kind="wish"]').click();
  await page.locator('[data-ex="w-kitei"]').getByRole('button', { name: /本人希望記入欄に入れる/ }).click();
  await page.locator('[data-kind="motivation"]').click();
  await page.locator('[data-tag="arubaito"]').click();
  await cards.nth(1).getByRole('button', { name: /志望動機の欄に入れる/ }).click();
  await page.getByTestId('ex-append').click();
  const s = await stored(page);
  expect(s.drafts[0].wish).toBe('貴社の規定に従います。');
  expect(s.drafts[0].motivation.split('\n')).toHaveLength(2);
  await tab(page, '履歴書');
  await expect(page.locator('#app .sheet[data-sheet="2"] .wish')).toContainText('貴社の規定に従います。');
});

test('チェック: 「〃」・(株)・西暦の混在を見つけて、その欄に移動する', async ({ page }) => {
  await page.goto('./');
  await fillBasic(page);
  await page.getByTestId('add-work').click();
  await field(page, 'work.0.y').fill('2020');
  await field(page, 'work.0.m').selectOption('4');
  await field(page, 'work.0').fill('(株)サンプル 入社');
  await page.getByTestId('add-work').click();
  await field(page, 'work.1').fill('〃 退職');
  await field(page, 'motivation').fill('2020年から販売の仕事をしています。');
  await page.getByTestId('open-checks').click();
  const d = page.getByTestId('checks-dialog');
  await expect(d.locator('[data-issue="ditto-work-1"]')).toContainText('〃');
  await expect(d.locator('[data-issue="abbr-work.0"]')).toContainText('株式会社');
  await expect(d.locator('[data-issue="era-mix"]')).toBeVisible();
  await d.locator('[data-issue="ditto-work-1"] button').click();
  await expect(d).toBeHidden();
  await expect(field(page, 'work.1')).toBeFocused();
});

test('写真: 選んで 3:4 に切り抜き、プレビューと保存に入る（外部への通信なし）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.goto('./');
  const png = await samplePng(page);
  await page.getByTestId('photo-input').setInputFiles({ name: 'face.png', mimeType: 'image/png', buffer: png });
  const dlg = page.getByTestId('crop-dialog');
  await expect(dlg.getByTestId('crop-frame')).toBeVisible();
  await dlg.getByTestId('crop-zoom').fill('1.5');
  await dlg.getByTestId('crop-frame').focus();
  await page.keyboard.press('ArrowLeft');
  const box = (await dlg.getByTestId('crop-frame').boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, box.y + 110, { steps: 3 });
  await page.mouse.up();
  await dlg.getByTestId('crop-done').click();
  await expect(dlg).toBeHidden();
  await expect(page.getByTestId('photo-thumb')).toBeVisible();
  const img = page.locator('#app .sheet[data-sheet="1"] .photo img');
  await expect(img).toHaveCount(1);
  const size = await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight]);
  expect(size[0] / size[1]).toBeCloseTo(0.75, 2);
  const s = await stored(page);
  expect(s.drafts[0].photo).toMatch(/^data:image\/jpeg;base64,/);
  await page.getByTestId('photo-clear').click();
  await expect(page.locator('#app .sheet[data-sheet="1"] .photo img')).toHaveCount(0);
  expect(ext).toEqual([]);
});

test('下書き: 新規・複製・切り替え・削除、JSON のバックアップの往復', async ({ page }) => {
  await page.goto('./');
  await field(page, 'name').fill('一人目');
  await tab(page, '下書き・保存');
  await page.getByTestId('new-draft').click();
  await expect(page.getByTestId('draft-select').locator('option')).toHaveCount(2);
  await tab(page, '履歴書');
  await expect(field(page, 'name')).toHaveValue('');
  await field(page, 'name').fill('二人目');
  await page.getByTestId('draft-select').selectOption({ index: 0 });
  await expect(field(page, 'name')).toHaveValue('一人目');
  await tab(page, '下書き・保存');
  await page.locator('.draft').first().getByRole('button', { name: '複製' }).click();
  await expect(page.locator('.draft')).toHaveCount(3);
  await expect(page.locator('.draft.cur .draft-title')).toHaveValue('履歴書のコピー');
  // バックアップ
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-json').click()]);
  expect(dl.suggestedFilename()).toMatch(/^rireki-backup-\d{8}\.json$/);
  const json = JSON.parse(await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8'));
  expect(json.app).toBe('rireki');
  expect(json.drafts.map((d: { name: string }) => d.name)).toEqual(['一人目', '二人目', '一人目']);
  // 削除
  await page.locator('.draft').nth(2).getByRole('button', { name: /削除/ }).click();
  await page.locator('.draft').nth(2).getByRole('button', { name: '削除する' }).click();
  await expect(page.locator('.draft')).toHaveCount(2);
  // 読み込み（上書きせずに足す）
  await page.getByTestId('import-json').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await expect(page.getByTestId('import-msg')).toContainText('3 件の下書きを読み込みました');
  await expect(page.locator('.draft')).toHaveCount(5);
  await page.getByTestId('import-json').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByTestId('import-msg')).toContainText('バックアップではない');
});

test('この端末から消去: 下書き・写真・訪問の記録が消え、再読み込みしても戻らない', async ({ page }) => {
  await page.goto('./');
  await fillBasic(page);
  await stored(page);
  expect(await page.evaluate(() => localStorage.getItem('dougu:v1:visit:rireki'))).not.toBeNull();
  await page.getByTestId('wipe').click();
  await expect(page.getByTestId('wipe-dialog')).toBeVisible();
  await page.getByTestId('wipe-confirm').click();
  await expect(page.getByTestId('toast')).toContainText('消去しました');
  await expect(field(page, 'name')).toHaveValue('');
  await page.waitForTimeout(700);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rireki:') || k === 'dougu:v1:visit:rireki'));
  expect(keys).toEqual([]);
  await page.reload();
  await expect(field(page, 'name')).toHaveValue('');
  await expect(page.locator('#app .sheet[data-sheet="1"] .name-val')).toHaveText('');
});

test('キーボード: Ctrl+S で保存・Alt+数字でタブ・? で一覧・タブは ←→', async ({ page }) => {
  await page.goto('./');
  await field(page, 'name').fill('キー');
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('toast')).toContainText('保存しました');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rireki:v1')!).drafts[0].name)).toBe('キー');
  await page.keyboard.press('Alt+3');
  await expect(page.getByRole('tab', { name: '学歴の早見表' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: '学歴の早見表' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '文例' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: '文例' })).toBeFocused();
  await page.keyboard.press('?');
  await expect(page.getByTestId('help-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('help-dialog')).toBeHidden();
});

test('職務経歴書: 履歴書の職歴から会社を入れ、形式で並び順が変わる', async ({ page }) => {
  await page.goto('./');
  await field(page, 'name').fill('山田 花子');
  for (const [i, y, m, t] of [[0, '2015', '4', '株式会社アルファ 入社'], [1, '2018', '3', '一身上の都合により退職'], [2, '2018', '4', '株式会社ベータ 入社']] as const) {
    await page.getByTestId('add-work').click();
    await field(page, `work.${i}.y`).fill(y);
    await field(page, `work.${i}.m`).selectOption(m);
    await field(page, `work.${i}`).fill(t);
  }
  await tab(page, '職務経歴書');
  await page.getByTestId('cv-from-resume').click();
  await expect(page.getByTestId('cv-job')).toHaveCount(2);
  await field(page, 'cv.summary').fill('事務用品の営業として 8 年間、法人のお客様を担当しました。');
  const cv = page.locator('#app .cv-sheet');
  await expect(cv.locator('.cv-company').first()).toHaveText('株式会社ベータ');
  await expect(cv.locator('.cv-period').nth(1)).toContainText('平成27年4月〜平成30年3月（3年）');
  await page.getByTestId('cv-style').getByRole('radio', { name: '編年体', exact: true }).check();
  await expect(cv.locator('.cv-company').first()).toHaveText('株式会社アルファ');
  await page.getByTestId('cv-style').getByRole('radio', { name: 'キャリア式' }).check();
  await field(page, 'cv.job.0.field').fill('法人営業');
  await field(page, 'cv.job.1.field').fill('法人営業');
  await expect(cv.locator('.cv-gh')).toContainText('法人営業（通算');
  await expect(cv).toContainText('事務用品の営業として');
});

test('スマホ幅: 入力とプレビューを切り替え、プレビューは縮小して全体が見える', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'スマホ幅だけ');
  await page.goto('./');
  await expect(page.locator('.work-preview')).toBeHidden();
  await page.getByTestId('view-preview').click();
  await expect(page.locator('.work-preview')).toBeVisible();
  const z = Number(await page.getByTestId('preview').getAttribute('data-zoom'));
  expect(z).toBeLessThan(0.5);
  const w = await page.locator('#app .sheet').first().evaluate((el) => el.getBoundingClientRect().width);
  expect(w).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('ダークモードは編集画面だけ（紙面は白のまま）', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('theme').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe('rgb(255, 255, 255)');
  const sheetBg = await page.locator('#app .sheet').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(sheetBg).toBe('rgb(255, 255, 255)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('ランディングの初期画面（早見表・文例・JIS・B5）', async ({ page }) => {
  await page.goto('gakureki-hayamihyou/');
  await expect(page.getByRole('tab', { name: '学歴の早見表' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('jiko-pr/');
  await expect(page.locator('[data-kind="pr"]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('arubaito/');
  await expect(page.locator('#app .sheets')).toHaveAttribute('data-paper', 'B5');
  await page.goto('kouseiroudoushou-yoshiki/');
  await expect(page.locator('#app .sheets')).toHaveAttribute('data-format', 'mhlw');
});
