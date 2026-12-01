import { expect, test } from '@playwright/test';
import { mm, open, pick, tab, watchExternal } from './helpers.ts';

test('場面を選ぶ → 目安と注意 → 書き方（大字・表書き・図） → のし紙（A4 の印刷レイアウト）', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  await open(page);
  // 目安
  await pick(page, '場面', '香典');
  await pick(page, '相手との関係', '祖父母');
  await pick(page, 'あなたの年代', '30代');
  await expect(page.getByTestId('range')).toHaveText('1万〜3万円');
  await expect(page.getByTestId('notice-ok')).toBeVisible();
  await page.getByTestId('amount').fill('20000');
  await expect(page.getByTestId('notice-even2')).toBeVisible();
  await page.getByTestId('amount').fill('40000');
  await expect(page.getByTestId('notice-49')).toBeVisible();
  await page.getByTestId('amount').fill('3万');
  await expect(page.getByTestId('notice-ok')).toBeVisible();
  await expect(page.getByTestId('soba-daiji')).toHaveText('金参萬圓也');
  await page.getByTestId('amount').fill('abc');
  await expect(page.getByTestId('notices')).toContainText('1 円以上の金額');
  await page.getByTestId('amount').fill('30000');

  // 書き方
  await page.getByTestId('to-kakikata').click();
  await expect(page.getByRole('tab', { name: /^書き方/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('daiji')).toHaveText('金参萬圓也');
  await pick(page, '字体', '新字体（万・円）');
  await expect(page.getByTestId('daiji')).toHaveText('金参万円也');
  await page.getByTestId('nari').uncheck();
  await expect(page.getByTestId('daiji')).toHaveText('金参万円');
  await pick(page, '字体', '旧字体（萬・圓）');
  await page.getByTestId('nari').check();
  await page.getByTestId('religion').selectOption('shinshuu');
  await expect(page.getByRole('radio', { name: /^御仏前/ })).toBeChecked();
  await page.getByTestId('religion').selectOption('shintou');
  await expect(page.getByRole('radio', { name: /^御玉串料/ })).toBeChecked();
  await expect(page.getByTestId('musubi')).toHaveText('黒白の結び切り');
  await expect(page.getByTestId('usuzumi')).toContainText('薄墨で書きます');
  await page.getByTestId('k-name').fill('山田太郎');
  await page.getByTestId('k-address').fill('東京都港区1-2-3');
  await expect(page.getByTestId('fig-soto')).toHaveAttribute('aria-label', /御玉串料.*山田太郎/);
  await expect(page.getByTestId('fig-naka-omote')).toHaveAttribute('aria-label', /金参萬圓也/);
  await expect(page.getByTestId('fig-naka-ura')).toHaveAttribute('aria-label', /東京都港区一‐二‐三/);

  // のし紙
  await page.getByTestId('k-to-noshi').click();
  await expect(page.getByRole('tab', { name: /^のし紙印刷/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('noshi-omote')).toHaveValue('御玉串料');
  await expect(page.getByTestId('noshi-names')).toHaveValue('山田太郎');
  await expect(page.getByTestId('noshi-mark')).not.toBeChecked();
  await page.getByTestId('preset').selectOption('oiwai');
  await page.getByTestId('noshi-names').fill('山田太郎\n佐藤花子');
  await expect(page.getByTestId('preview').locator('svg[role=img]')).toHaveAttribute('aria-label', /御祝.*山田太郎・佐藤花子.*紅白の蝶結び、のしあり/);
  await expect(page.getByTestId('preview').locator('[data-noshi]')).toHaveCount(1);

  // 印刷: のし紙だけ・紙の実寸（A4 = 210×297mm）・@page
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('#print-root .sheet');
  await expect(sheet).toBeVisible();
  const box = (await sheet.boundingBox())!;
  expect(box.width).toBeCloseTo(mm(210), 0);
  expect(box.height).toBeCloseTo(mm(297), 0);
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('footer.site-footer')).toBeHidden();
  expect(await page.locator('#noshi-page').textContent()).toBe('@page{size:210mm 297mm;margin:0}');
  await page.emulateMedia({ media: 'screen' });

  // 紙を B5・A3・短冊に
  for (const [label, w, h] of [['B5（182×257mm）', 182, 257], ['A3（297×420mm）', 297, 420]] as const) {
    await pick(page, '紙の大きさ', label);
    await page.emulateMedia({ media: 'print' });
    const b = (await sheet.boundingBox())!;
    expect(b.width).toBeCloseTo(mm(w), 0);
    expect(b.height).toBeCloseTo(mm(h), 0);
    await page.emulateMedia({ media: 'screen' });
  }
  await pick(page, '紙の大きさ', '短冊（60×200mm を A4 に 3 枚）');
  await expect(page.locator('#print-root [data-cut]')).toHaveCount(3);
  expect(ext).toEqual([]);
});

test('印刷ボタンで window.print が呼ばれる・広告枠は既定でオフ', async ({ page }) => {
  await open(page, 'noshigami/');
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => void ((window as unknown as { __printed: number }).__printed += 1);
  });
  await page.getByTestId('print').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await expect(page.locator('.ad-slot, ins.adsbygoogle')).toHaveCount(0);
  await expect(page.locator('#print-root .ad-slot')).toHaveCount(0);
});

test('お返し: 一覧に追加 → 半返し・3 分の 1 → 合計 → CSV、時期（四十九日）', async ({ page }) => {
  await open(page, 'koudengaeshi/');
  await expect(page.getByRole('radio', { name: '香典返し', exact: true })).toBeChecked();
  await page.getByTestId('ok-date').fill('2026-12-01');
  await expect(page.getByTestId('timing')).toContainText('四十九日（忌明け）: 2027年1月18日（月）');
  await page.getByTestId('ok-religion').selectOption('shintou');
  await expect(page.getByTestId('timing')).toContainText('五十日祭');
  const add = async (name: string, amount: string) => {
    await page.getByTestId('ok-name').fill(name);
    await page.getByTestId('ok-amount').fill(amount);
    await page.getByTestId('ok-add').click();
  };
  await add('山田太郎', '10000');
  await page.getByTestId('ok-amount').fill('30000');
  await expect(page.getByTestId('ok-preview')).toContainText('10,000円');
  await page.getByTestId('ok-name').fill('佐藤, 花子');
  await page.getByTestId('ok-add').click();
  await add('鈴木', '5千');
  await expect(page.getByTestId('ok-row')).toHaveCount(3);
  await expect(page.getByTestId('ok-row-return')).toHaveText(['5,000円', '10,000円', '2,500円']);
  await expect(page.getByTestId('ok-total-received')).toHaveText('45,000円');
  await expect(page.getByTestId('ok-total-returned')).toHaveText('17,500円');
  await page.getByRole('combobox', { name: '山田太郎さんの割合' }).selectOption('1/3');
  await expect(page.getByTestId('ok-total-returned')).toHaveText('15,800円');
  // 未入力のエラー
  await page.getByTestId('ok-add').click();
  await expect(page.getByTestId('ok-form')).toContainText('名前を入れてください');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('ok-csv').click()]);
  expect(dl.suggestedFilename()).toBe('okaeshi-2026-12-01.csv');
  const csv = await (await dl.createReadStream()).toArray().then((b) => Buffer.concat(b).toString('utf8'));
  expect(csv.startsWith('﻿種類,名前')).toBe(true);
  expect(csv).toContain('"佐藤, 花子"');
  expect(csv).toContain('香典返し,山田太郎,,10000,1/3,3300');
  expect(csv.trimEnd().split('\r\n').at(-1)).toBe('合計,,,45000,,15800,,0/3');

  // 保存と復元
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByTestId('ok-row')).toHaveCount(3);
  await expect(page.getByTestId('ok-date')).toHaveValue('2026-12-01');
  await page.getByRole('button', { name: '鈴木さんを一覧から消す' }).click();
  await expect(page.getByTestId('ok-row')).toHaveCount(2);
  await page.getByTestId('ok-to-noshi').click();
  await expect(page.getByTestId('noshi-omote')).toHaveValue('偲草');
});

test('記録帳: 記録・検索・CSV・お返しの一覧へ、保存と復元', async ({ page }) => {
  await open(page);
  await page.getByTestId('amount').fill('30000');
  await page.getByTestId('to-kiroku').click();
  await tab(page, '記録帳');
  await expect(page.getByTestId('kiroku-row')).toHaveCount(1);
  await page.getByTestId('kiroku-person').fill('田中一郎');
  await page.getByTestId('kiroku-scene').selectOption('shussan');
  await page.getByTestId('kiroku-amount').fill('10000');
  await page.getByTestId('kiroku-memo').fill('ベビー服も');
  await page.getByTestId('kiroku-add').click();
  await expect(page.getByTestId('kiroku-row')).toHaveCount(2);
  await page.getByTestId('kiroku-q').fill('田中');
  await expect(page.getByTestId('kiroku-row')).toHaveCount(1);
  await expect(page.getByTestId('kiroku-sum')).toContainText('いただいた 10,000円');
  await page.getByTestId('kiroku-q').fill('ご祝儀');
  await expect(page.getByTestId('kiroku-row')).toHaveCount(1);
  await expect(page.getByTestId('kiroku-row')).toContainText('贈った');
  await page.getByTestId('kiroku-q').fill('');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('kiroku-csv').click()]);
  const csv = await (await dl.createReadStream()).toArray().then((b) => Buffer.concat(b).toString('utf8'));
  expect(csv).toContain('2026-12-01,いただいた,田中一郎,出産祝い,10000,ベビー服も');
  await page.getByRole('button', { name: '田中一郎さんをお返しの一覧へ' }).click();
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await tab(page, '記録帳');
  await expect(page.getByTestId('kiroku-row')).toHaveCount(2);
  await tab(page, 'お返し');
  await expect(page.getByTestId('ok-row')).toHaveCount(1);
  await expect(page.getByTestId('ok-row')).toContainText('田中一郎');
});

test('保存と復元: 場面・金額・字体・名前・のし紙の入力が残る', async ({ page }) => {
  await open(page);
  await pick(page, '場面', '出産祝い');
  await pick(page, '相手との関係', '兄弟姉妹');
  await page.getByTestId('amount').fill('20000');
  await tab(page, '書き方');
  await pick(page, '字体', '新字体（万・円）');
  await page.getByTestId('k-name').fill('山田花子');
  await tab(page, 'のし紙印刷');
  await page.getByTestId('noshi-omote').fill('御出産御祝');
  await pick(page, '紙の大きさ', 'B5（182×257mm）');
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('radio', { name: '出産祝い', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '兄弟姉妹', exact: true })).toBeChecked();
  await expect(page.getByTestId('amount')).toHaveValue('20000');
  await tab(page, '書き方');
  await expect(page.getByTestId('daiji')).toHaveText('金弐万円也');
  await expect(page.getByTestId('k-name')).toHaveValue('山田花子');
  await tab(page, 'のし紙印刷');
  await expect(page.getByTestId('noshi-omote')).toHaveValue('御出産御祝');
  await expect(page.getByRole('radio', { name: 'B5（182×257mm）' })).toBeChecked();
  // 設定から全部消す
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /設定/ }).click();
  await page.getByRole('button', { name: '保存した内容をすべて消す' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'すべて消しました' })).toBeVisible();
});

test('キーボード: 1〜5 でタブ、/ で記録帳の検索、矢印でタブ移動', async ({ page }) => {
  await open(page);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('3');
  await expect(page.getByRole('tab', { name: /^のし紙印刷/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /^お返し/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('/');
  await expect(page.getByTestId('kiroku-q')).toBeFocused();
});

test('ダークモード（画面のみ）: 設定で切り替え、のし紙の紙面は白のまま', async ({ page }) => {
  await open(page, 'noshigami/');
  await page.getByRole('button', { name: /設定/ }).click();
  await pick(page, '画面の色（印刷するのし紙はいつも白）', 'ダーク');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(26, 22, 20)');
  expect(await page.locator('[data-testid=preview] .sheet').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('外部への通信は 0 件（全タブを操作しても）', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  await open(page);
  for (const t of ['書き方', 'のし紙印刷', 'お返し', '記録帳', '金額の目安']) await tab(page, t);
  await page.goto('kouden/');
  await page.goto('terms/');
  expect(ext).toEqual([]);
});
