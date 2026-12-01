import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { KEY, NOW, SAMPLE, seed, stored, tab, watchExternal } from './helpers.ts';

const ILLUST = 'e2e/fixtures/pet-illust.png';

test('ペット登録 → 年齢 → ごはんの量 → 体重の記録 → グラフ（外部への通信 0 件）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await page.getByTestId('welcome-add').click();
  const form = page.getByTestId('pet-form');
  await form.getByLabel('なまえ（必須）').fill('ポチ');
  await form.getByLabel('体の大きさ（大人のとき）').selectOption('small');
  await form.getByLabel('誕生日', { exact: true }).fill('2023-12-11');
  await form.getByLabel('避妊・去勢済み').check();
  await page.getByTestId('pf-photo').setInputFiles(ILLUST);
  await expect(form.locator('img.avatar')).toBeVisible();
  await page.getByTestId('pf-save').click();
  await expect(page.getByRole('heading', { name: 'ポチ', level: 2 })).toBeVisible();
  await expect(page.getByTestId('home-age')).toContainText('3歳');
  await expect(page.getByTestId('home-age')).toContainText('約28歳');
  await expect(page.getByTestId('home-age')).toContainText('成犬期');

  // 年齢: 登録したペットの誕生日で計算
  await tab(page, '年齢');
  await expect(page.getByTestId('age-result')).toContainText('小型犬の 3歳 は、人間でいうと 約28歳');
  await page.getByTestId('age-size').getByLabel('大型', { exact: true }).check();
  await expect(page.getByTestId('age-result')).toContainText('約26歳');
  await expect(page.locator('[data-testid=age-table] tr.hl th')).toHaveText('3歳');

  // ごはん: 5kg・避妊去勢済み（×1.6）・350kcal/100g・2 回 → 1 日 約107g・1 回 約53.5g
  await tab(page, 'ごはん');
  await expect(page.getByTestId('food-factor')).toHaveValue('dogNeutered');
  await page.getByTestId('food-kg').fill('5');
  await page.getByTestId('food-kcal').fill('350');
  await page.getByTestId('food-times').fill('2');
  await expect(page.getByTestId('food-day')).toHaveText('約107g');
  await expect(page.getByTestId('food-meal')).toHaveText('約54g');
  await expect(page.getByTestId('food-der')).toHaveText('374kcal');
  await page.getByTestId('food-times').fill('3');
  await expect(page.getByTestId('food-meal')).toHaveText('約36g');
  // おやつ: 上限（10%）は約37kcal。50kcal で超過の表示、フードはそのぶん減る
  await expect(page.getByTestId('treat-limit')).toContainText('約37kcal');
  await page.getByTestId('food-treat').fill('50');
  await expect(page.getByTestId('treat-limit')).toContainText('こえています');
  await expect(page.getByTestId('food-day')).toHaveText('約93g');

  // 体重を 2 回記録 → グラフと増減
  await tab(page, '記録');
  await page.getByLabel('日付', { exact: true }).first().fill('2026-11-11');
  await page.getByTestId('w-kg').fill('4.8');
  await page.getByTestId('w-add').click();
  await page.getByLabel('日付', { exact: true }).first().fill('2026-12-11');
  await page.getByTestId('w-kg').fill('5.1');
  await page.getByTestId('w-add').click();
  await expect(page.getByTestId('weight-chart').locator('circle')).toHaveCount(2);
  await expect(page.getByTestId('w-changes')).toContainText('+0.3kg（+6.3%）');
  await expect(page.getByText('1 か月で ±5% 以上の変化があります')).toBeVisible();

  const s = await stored(page);
  expect(s.pets[0].name).toBe('ポチ');
  expect(s.pets[0].photo).toMatch(/^data:image\/jpeg;base64,/);
  expect(s.pets[0].food.times).toBe(3);
  expect(s.weights.map((w: { kg: number }) => w.kg)).toEqual([4.8, 5.1]);
  expect(ext).toEqual([]);
});

test('今日のお世話: チェックと連続日数（今日がまだなら昨日まで）', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./');
  await expect(page.getByTestId('streak')).toContainText('連続 3 日');
  await expect(page.getByTestId('streak')).toContainText('あと 3 項目');
  for (const id of ['food-pm', 'toilet', 'water']) await page.getByTestId('checks').locator(`[data-check="${id}"]`).click();
  await expect(page.getByTestId('streak')).toContainText('ぜんぶ済みました');
  await expect(page.getByTestId('streak')).toContainText('連続 4 日');
  await page.getByTestId('checks').locator('[data-check="water"]').click();
  await expect(page.getByTestId('streak')).toContainText('連続 3 日');
  expect((await stored(page)).checks.p1['2026-12-11'].sort()).toEqual(['food-am', 'food-pm', 'toilet', 'walk']);
  // ペットの切り替え
  await page.getByRole('button', { name: 'たま' }).click();
  await expect(page.getByRole('heading', { name: 'たま', level: 2 })).toBeVisible();
  await expect(page.getByTestId('home-age')).toContainText('10歳8か月');
  await expect(page.getByTestId('home-age')).toContainText('約58歳');
});

test('予定: 次回の日・あと何日・すぎています・済んだ・時期の外', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./');
  // ホームには近い順に 3 件
  const next = page.locator('#next .due');
  await expect(next).toHaveCount(3);
  await expect(next.first()).toContainText('ノミ・マダニ予防');
  await expect(next.first()).toContainText('10日すぎています');
  await expect(next.nth(1)).toContainText('フィラリア予防');
  await expect(next.nth(1)).toContainText('あと4日');
  await tab(page, '予定');
  const list = page.getByTestId('care-list');
  await expect(list.locator('li')).toHaveCount(4);
  await expect(list.locator('li').nth(2)).toContainText('混合ワクチン');
  await expect(list.locator('li').nth(2)).toContainText('あと9日');
  // フィラリアを済んだに → 12 月の次は時期の外なので翌年 5/1
  const fil = list.locator('li', { hasText: 'フィラリア予防' });
  await fil.getByRole('button', { name: '今日済んだ' }).click();
  await expect(fil).toContainText('2027年5月1日');
  // 新しく追加（健康診断・前回 2026/1/10 → 次回 2027/1/10）
  await page.getByTestId('care-add').click();
  await page.getByLabel('種類').selectOption('checkup');
  await page.getByTestId('cf-last').fill('2026-01-10');
  await expect(page.getByTestId('cf-due')).toContainText('2027年1月10日');
  await page.getByTestId('cf-save').click();
  await expect(list.locator('li', { hasText: '健康診断' })).toContainText('あと30日');
  const s = await stored(page);
  expect(s.care.find((c: { kind: string }) => c.kind === 'filaria').last).toBe('2026-12-11');
});

test('費用: 記録して月・年・カテゴリで集計、すべてのペットの合計', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./?v=record');
  const totals = page.getByTestId('cost-totals');
  await expect(totals).toContainText('10,800円');
  await expect(page.getByTestId('cost-year')).toHaveText('21,100円');
  await page.getByTestId('c-amount').fill('3000');
  await page.getByTestId('c-cat').selectOption('treat');
  await page.getByTestId('c-add').click();
  await expect(totals).toContainText('13,800円');
  await expect(page.getByTestId('cost-year')).toHaveText('24,100円');
  await expect(page.locator('.cat-list li').first()).toContainText('病院・お薬');
  await page.locator('#costs').getByLabel('すべてのペット').check();
  await expect(page.getByTestId('cost-year')).toHaveText('26,600円');
  await page.getByRole('button', { name: '前の年' }).click();
  await expect(page.getByTestId('cost-year')).toHaveText('0円');
});

test('年間の費用のシミュレーション', async ({ page }) => {
  await page.goto('petto-hiyou/');
  await expect(page.locator('#sim')).toBeVisible();
  await page.getByRole('button', { name: '猫の例' }).click();
  for (const el of await page.locator('[data-testid^=sim-]').filter({ has: page.locator('xpath=self::input') }).all()) await el.fill('0');
  await page.getByTestId('sim-food').fill('4000');
  await page.getByTestId('sim-trim').fill('36000');
  await page.getByTestId('sim-years').fill('10');
  await expect(page.getByTestId('sim-yearly')).toHaveText('84,000円');
  await expect(page.getByTestId('sim-result')).toContainText('7,000円');
  await expect(page.getByTestId('sim-result')).toContainText('840,000円');
});

test('迷子のチラシ: 印刷は A4 縦 1 枚（210×297mm）で、ほかの部分と広告は出ない', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('maigo-chirashi/');
  await page.getByLabel('いなくなった場所').fill('みどり市 中央公園の近く');
  await page.getByLabel('連絡先（チラシに大きく出ます）').fill('090-0000-0000（飼い主）');
  await page.getByLabel('いなくなった日').fill('2026-12-10');
  // 画面の見本
  await expect(page.locator('.preview .sheet')).toContainText('迷い犬をさがしています');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('#print-root .sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('こむぎ');
  await expect(sheet).toContainText('みどり市 中央公園の近く');
  await expect(sheet).toContainText('090-0000-0000');
  await expect(sheet).toContainText('右の前足の先が白い');
  await expect(sheet).toContainText('2026年12月10日');
  const box = (await sheet.boundingBox())!;
  const mm = 96 / 25.4;
  expect(Math.abs(box.width - 210 * mm)).toBeLessThan(2);
  expect(Math.abs(box.height - 297 * mm)).toBeLessThan(2);
  for (const sel of ['.tabs', '.site-footer', '.seo', '#rt', '.hero', '.ad-slot']) {
    const loc = page.locator(sel);
    if (await loc.count()) await expect(loc.first()).toBeHidden();
  }
  // PDF にすると A4（595×842pt）1 ページ
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  const mb = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/)!;
  expect(Math.round(Number(mb[1]))).toBe(595);
  expect(Math.round(Number(mb[2]))).toBe(842);
});

test('申し送りシート: 登録情報・ごはんの量・予定が入り、A4 1 枚で印刷', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('azukeru/');
  await page.getByLabel('お薬').fill('朝ごはんに混ぜて 1 錠');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('#print-root .sheet');
  await expect(sheet).toContainText('お世話の申し送り');
  await expect(sheet).toContainText('こむぎ');
  await expect(sheet).toContainText('1回 約');
  await expect(sheet).toContainText('朝ごはんに混ぜて 1 錠');
  await expect(sheet).toContainText('混合ワクチン');
  const box = (await sheet.boundingBox())!;
  expect(Math.abs(box.height - (297 * 96) / 25.4)).toBeLessThan(2);
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
});

test('バックアップを書き出して、消したあと復元できる・CSV の書き出し', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./?v=more&s=data');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').click()]);
  expect(dl.suggestedFilename()).toBe('petto-backup-2026-12-11.json');
  const json = readFileSync((await dl.path())!, 'utf8');
  expect(JSON.parse(json).pets).toHaveLength(2);

  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-weights').click()]);
  const text = readFileSync((await csv.path())!, 'utf8');
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain('2026-12-08,こむぎ,4');
  const [csv2] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-costs').click()]);
  expect(readFileSync((await csv2.path())!, 'utf8')).toContain('2026-12-05,こむぎ,トリミング,6600,');

  // すべて消す → 復元
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'この端末のデータをすべて消す' }).click();
  expect((await stored(page)).pets).toEqual([]);
  await page.getByTestId('restore').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(page.getByTestId('data-msg')).toHaveText('2匹のデータを戻しました');
  const s = await stored(page);
  expect(s.pets.map((p: { name: string }) => p.name)).toEqual(['こむぎ', 'たま']);
  expect(s.weights).toHaveLength(7);
  await page.reload();
  await expect(page.getByRole('button', { name: 'こむぎ' })).toBeVisible();
  // 壊れたファイルは取り込まない
  await page.getByTestId('restore').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
  await expect(page.getByTestId('data-msg')).toContainText('JSON として読めませんでした');
});

test('キーボード: 1〜6 で画面を切り替え・タブは矢印キー・Esc で窓を閉じる', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await page.locator('body').press('2');
  await expect(page.getByRole('tab', { name: '年齢' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'ごはん' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'ごはん' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'もっと' })).toHaveAttribute('aria-selected', 'true');
  // 入力中は切り替えない
  await page.keyboard.press('3');
  await page.getByTestId('food-kg').focus();
  await page.keyboard.press('1');
  await expect(page.getByRole('tab', { name: 'ごはん' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('1');
  await page.getByRole('button', { name: '編集' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('ダークモードの切り替えが保存され、読み込み時から反映される', async ({ page }) => {
  await page.goto('./?v=more&s=data');
  await page.getByTestId('theme').getByLabel('ダーク').check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect((await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)).settings.theme).toBe('dark');
  await page.goto('inu-nenrei/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('登録なしでも計算できる（ランディングの犬・猫・大きさの指定）', async ({ page }) => {
  await page.goto('neko-nenrei/');
  await expect(page.getByTestId('age-sp').locator('input[value=cat]')).toBeChecked();
  await page.getByTestId('age-years').fill('10');
  await expect(page.getByTestId('age-result')).toContainText('猫の 10歳 は、人間でいうと 約56歳');
  await expect(page.getByTestId('age-stage')).toHaveText('シニア期');
  await page.goto('oogata-ken/');
  await expect(page.getByTestId('age-size').locator('input[value=large]')).toBeChecked();
  await page.goto('neko-gohan-ryou/');
  await expect(page.getByTestId('food-factor')).toHaveValue('catNeutered');
  await page.getByTestId('food-kg').fill('4');
  await expect(page.getByTestId('food-day')).toHaveText('約63g');
});
