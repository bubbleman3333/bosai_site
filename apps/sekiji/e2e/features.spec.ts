import { expect, test } from '@playwright/test';
import { CSV, mm, open, pick, setup, tab, watchExternal } from './helpers.ts';

test('招待客の取り込み → 自動配置 → 手直し → 元に戻す（外部への通信 0 件）', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  await open(page);
  await page.getByTestId('csv-file').setInputFiles({ name: 'guests.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await expect(page.getByTestId('import-msg')).toContainText('12 人を追加しました');
  // 集計: 招待客 12・出席 10・未定 1・欠席 1・子ども 1・アレルギー 2
  const sum = page.getByTestId('summary');
  for (const [k, v] of [['招待客', '12'], ['出席', '10'], ['未定', '1'], ['欠席', '1'], ['子ども', '1'], ['アレルギー等', '2']])
    await expect(sum.locator('.stat', { hasText: k }).first().locator('dd')).toContainText(v);
  await expect(sum).toContainText('引出物: A 2 個・B 7 個・C 1 個');

  await tab(page, '席の配置');
  await page.getByTestId('v-tables').fill('4');
  await page.getByTestId('v-tables').press('Tab');
  await page.getByTestId('v-per').fill('6');
  await page.getByTestId('v-per').press('Tab');
  await expect(page.getByTestId('capacity')).toContainText('出席・未定 11 人');
  await expect(page.getByTestId('capacity')).toContainText('24 席');
  await expect(page.getByTestId('waiting').locator('button')).toHaveCount(11);
  await page.getByTestId('auto-run').click();
  await expect(page.getByTestId('waiting')).toHaveCount(0);
  await expect(page.getByTestId('issues-ok')).toBeVisible();
  // 欠席の人は座らない
  await expect(page.locator('[data-seat][aria-label*="今井"]')).toHaveCount(0);

  // 同じシードなら同じ配置
  const snap = async () => page.locator('[data-seat]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).join('|'));
  const first = await snap();
  await page.getByTestId('auto-run').click();
  expect(await snap()).toBe(first);

  // 手直し: 座っている人を選んで、空席に置く
  await page.getByRole('radio', { name: '卓ごとの一覧' }).check();
  const occupied = page.locator('[data-seat][data-guest]').first();
  const name = (await occupied.getAttribute('data-guest'))!;
  await occupied.click();
  await expect(page.getByTestId('picked-bar')).toContainText(`選択中: ${name}`);
  const empty = page.locator('[data-seat][aria-label^="空席"]').last();
  const target = (await empty.getAttribute('data-seat'))!;
  await empty.click();
  await expect(page.getByTestId('toast')).toContainText(`${name}さんを`);
  await expect(page.locator(`[data-seat="${target}"]`)).toHaveAttribute('aria-label', new RegExp(name));

  // 固定して別の案 → 固定した人は同じ席
  await page.locator(`[data-seat="${target}"]`).click();
  await page.getByTestId('pin-toggle').click();
  await page.keyboard.press('Escape');
  await page.getByTestId('auto-next').click();
  await expect(page.locator(`[data-seat="${target}"]`)).toHaveAttribute('aria-label', new RegExp(`^${name}.*（固定）`));

  // 元に戻す（Ctrl+Z）
  await expect(page.getByTestId('seed')).toHaveValue('2');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('seed')).toHaveValue('1');
  await page.getByTestId('redo').click();
  await expect(page.getByTestId('seed')).toHaveValue('2');
  expect(ext).toEqual([]);
});

test('一緒にしない組み合わせ: 編集で登録すると、自動配置で別の卓になる', async ({ page }) => {
  await setup(page);
  await tab(page, '招待客リスト');
  await page.getByRole('button', { name: '川辺 誠さんを編集' }).click();
  const row = page.locator('.guest-row[data-guest="川辺 誠"]');
  await row.locator('select[data-testid$="-avoid"]').selectOption({ label: '木島 拓也（職場）' });
  await expect(row.locator('.chip')).toContainText('木島 拓也');
  await tab(page, '席の配置');
  await page.getByTestId('auto-run').click();
  await page.getByRole('radio', { name: '卓ごとの一覧' }).check();
  const tableOf = async (n: string) => page.locator('.tcard', { has: page.locator(`[data-guest="${n}"]`) }).getAttribute('aria-label');
  expect(await tableOf('川辺 誠')).not.toBe(await tableOf('木島 拓也'));
  await expect(page.getByTestId('issues-ok')).toBeVisible();
});

test('ドラッグで席に置く（パソコン）', async ({ page, isMobile }, info) => {
  test.skip(info.project.name !== 'desktop' || !!isMobile, 'ドラッグはパソコンで確かめる');
  await open(page);
  await page.getByTestId('load-sample').click();
  await tab(page, '席の配置');
  const chip = page.getByTestId('waiting').getByRole('button', { name: /青葉 一郎/ });
  await chip.dragTo(page.locator('[data-seat="2-3"]'));
  await expect(page.locator('[data-seat="2-3"]')).toHaveAttribute('aria-label', /^青葉 一郎/);
  // 席から未着席の欄へ戻す
  await page.locator('[data-seat="2-3"]').dragTo(page.locator('.waiting h4'));
  await expect(page.locator('[data-seat="2-3"]')).toHaveAttribute('aria-label', /空席/);
});

test('席次表の印刷レイアウト: A3 二つ折りは 420×297mm × 2 ページ、A4 二つ折りは 297×210mm、広告は出ない', async ({ page }) => {
  await setup(page);
  await tab(page, '印刷・デザイン');
  await expect.poll(() => page.locator('#sekiji-page').evaluate((e) => e.textContent)).toMatch(/size: A3 landscape; margin: 0/);
  await page.emulateMedia({ media: 'print' });
  const pages = page.locator('#print-root .page');
  await expect(pages).toHaveCount(2);
  for (const b of [await pages.nth(0).boundingBox(), await pages.nth(1).boundingBox()]) {
    expect(Math.abs(b!.width - mm(420))).toBeLessThan(1);
    expect(Math.abs(b!.height - mm(297))).toBeLessThan(1);
  }
  // 名前・肩書き・高砂・あいさつ文が入る
  const inside = pages.nth(1);
  await expect(inside.locator('.entry[data-guest="青葉 一郎"]')).toBeVisible();
  await expect(inside.locator('.c-takasago')).toContainText('高砂');
  await expect(inside.getByTestId('greeting')).toContainText('本日は');
  // 長い肩書きは縮小（2 行）されて枠からはみ出さない
  const long = inside.locator('.entry[data-guest="青葉 一郎"] .e-title');
  await expect(long).toHaveAttribute('data-shrunk', '1');
  await expect(long.locator('span')).toHaveCount(2);
  const col = await inside.locator('.c-col', { has: page.locator('.entry[data-guest="青葉 一郎"]') }).boundingBox();
  const tb = await long.boundingBox();
  expect(tb!.width).toBeLessThanOrEqual(col!.width + 1);
  // 欠席の人・広告・操作部品は印刷に出ない
  await expect(page.locator('#print-root .entry[data-guest="今井 翔"]')).toHaveCount(0);
  await expect(page.locator('#print-root .ad-slot, #print-root button')).toHaveCount(0);
  await expect(page.locator('.tabs')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();

  await page.emulateMedia({ media: 'screen' });
  await page.getByTestId('p-format').selectOption('A4fold');
  await expect.poll(() => page.locator('#sekiji-page').evaluate((e) => e.textContent)).toMatch(/size: A4 landscape/);
  await page.emulateMedia({ media: 'print' });
  const b = await pages.nth(0).boundingBox();
  expect(Math.abs(b!.width - mm(297))).toBeLessThan(1);
  expect(Math.abs(b!.height - mm(210))).toBeLessThan(1);
  await page.emulateMedia({ media: 'screen' });
  await page.getByTestId('p-format').selectOption('A4');
  await expect(pages).toHaveCount(1);
  // 縦書き
  await pick(page, '文字の向き', '縦書き');
  await expect(page.locator('#print-root .entry.is-v').first()).toBeAttached();
});

test('席札・エスコートカード・受付名簿・座席表', async ({ page }) => {
  await setup(page);
  await tab(page, '印刷・デザイン');
  // 席札（二つ折り 4 面）: 11 人 → 3 枚、1 面目は左 14mm・上 38.5mm、折り目は 55mm 下
  await pick(page, '印刷するもの', '席札');
  await expect.poll(() => page.locator('#sekiji-page').evaluate((e) => e.textContent)).toMatch(/size: A4 portrait/);
  await page.emulateMedia({ media: 'print' });
  const pages = page.locator('#print-root .page');
  await expect(pages).toHaveCount(3);
  const pb = (await pages.first().boundingBox())!;
  expect(Math.abs(pb.width - mm(210))).toBeLessThan(1);
  expect(Math.abs(pb.height - mm(297))).toBeLessThan(1);
  const c0 = (await pages.first().locator('.card-cell').first().boundingBox())!;
  expect(Math.abs(c0.x - pb.x - mm(14))).toBeLessThan(1);
  expect(Math.abs(c0.y - pb.y - mm(38.5))).toBeLessThan(1);
  expect(Math.abs(c0.width - mm(91))).toBeLessThan(1);
  expect(Math.abs(c0.height - mm(110))).toBeLessThan(1);
  const fold = (await pages.first().locator('.fold-line').first().boundingBox())!;
  expect(Math.abs(fold.y - c0.y - mm(55))).toBeLessThan(1);
  await page.emulateMedia({ media: 'screen' });
  // 名刺サイズ 10 面 → 2 枚
  await pick(page, '席札の形', '名刺サイズ 91×55mm・A4 10 面（平らなカード）');
  await expect(pages).toHaveCount(2);
  await expect(pages.first().locator('.card-cell')).toHaveCount(10);

  // エスコートカード: 五十音順、テーブル名入り
  await pick(page, '印刷するもの', 'エスコートカード');
  const names = await page.locator('#print-root .cf-name').evaluateAll((els) => els.map((e) => e.firstChild?.textContent ?? ''));
  expect(names.slice(0, 3)).toEqual(['青葉 一郎', '青葉 茂', '川辺 誠']);
  await expect(page.locator('#print-root .cf-table').first()).toContainText('テーブル');

  // 受付名簿: 五十音順（行の見出し）・欠席は入らない・未定は注記
  await pick(page, '印刷するもの', '受付名簿');
  const rows = page.locator('#print-root .meibo tbody tr');
  const text = await rows.evaluateAll((els) => els.map((e) => (e.querySelector('.mb-name') ?? e).textContent!.trim()));
  expect(text).toEqual(['あ行', '青葉 一郎 様', '青葉 茂 様', 'か行', '川辺 誠 様', '木島 拓也 様', 'さ行', '白石 ひより 様', '杉浦 健 様', 'た行', '高瀬 亮 様', 'は行', '日向 典子 様', '藤森 彩 様', 'ま行', '宮園 結衣 様', '村井 葵 様']);
  await expect(page.locator('#print-root .meibo tr[data-guest="村井 葵"]')).toContainText('出欠未定');
  await pick(page, '並べ方', 'テーブル順');
  await expect(page.locator('#print-root .mb-gyou').first()).toContainText('卓');

  // 座席表（会議・宴会）: A3 横
  await pick(page, '印刷するもの', '座席表');
  await pick(page, '紙', 'A3 横');
  await expect.poll(() => page.locator('#sekiji-page').evaluate((e) => e.textContent)).toMatch(/size: A3 landscape/);
  await expect(page.locator('#print-root .z-seat[data-guest="青葉 一郎"]')).toBeAttached();
});

test('デザイン: テンプレート 11 種・差し色・文字の大きさ', async ({ page }) => {
  await setup(page);
  await tab(page, '印刷・デザイン');
  await expect(page.locator('.tpl input')).toHaveCount(11);
  await page.locator('.tpl', { hasText: '洋・ネイビーのドット' }).click();
  await expect(page.locator('#print-root .page').first()).toHaveCSS('--p-accent', '#24365c');
  await page.getByRole('radio', { name: '差し色 #c25a7c' }).check();
  await expect(page.locator('#print-root .page').first()).toHaveCSS('--p-accent', '#c25a7c');
  await page.getByLabel(/文字の大きさ/).fill('1.2');
  await expect(page.getByText('文字の大きさ（120%）')).toBeVisible();
});

test('保存と復元: 再読み込みで残る・複数のイベント・JSON バックアップから復元', async ({ page, browser }) => {
  await setup(page);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tab', { name: /^招待客リスト/ })).toContainText('12');
  await tab(page, 'イベント・保存');
  await page.getByTestId('ev-label').fill('青葉家・白石家 披露宴');
  await page.getByTestId('new-event').click();
  await expect(page.getByTestId('ev-list').locator('li')).toHaveCount(2);
  await expect(page.getByTestId('ev-select')).toHaveValue(/.+/);
  const dl = page.waitForEvent('download');
  await page.getByTestId('backup').click();
  const file = await (await dl).path();
  // 別の（空の）ブラウザで復元
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto('./');
  await p2.getByRole('tab', { name: /^イベント・保存/ }).click();
  await p2.getByTestId('restore').setInputFiles(file);
  await expect(p2.getByTestId('restore-msg')).toContainText('2 件');
  await p2.getByTestId('ev-select').selectOption({ label: '青葉家・白石家 披露宴' });
  await p2.getByRole('tab', { name: /^席の配置/ }).click();
  await expect(p2.getByTestId('issues-ok')).toBeVisible();
  await expect(p2.getByTestId('capacity')).toContainText('出席・未定 11 人');
  await ctx.close();
});

test('キーボード: 数字でタブ、/ で検索、Esc で選択をやめる', async ({ page }) => {
  await setup(page);
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('3');
  await expect(page.getByRole('tab', { name: /^印刷/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('/');
  await expect(page.locator('#guest-q')).toBeFocused();
  await page.keyboard.type('しらいし');
  await expect(page.getByTestId('guest-list').locator('li')).toHaveCount(1);
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('2');
  await page.getByRole('radio', { name: '卓ごとの一覧' }).check();
  const seat = page.locator('[data-seat][data-guest]').first();
  await seat.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('picked-bar')).toContainText('選択中');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('picked-bar')).not.toContainText('選択中');
});

test('ランディングを JS ありで開くと、そのページのタブ・印刷の種類・会場で始まる', async ({ page }) => {
  for (const [path, tabName] of [
    ['sekifuda/', '印刷・デザイン'],
    ['uketsuke-meibo/', '印刷・デザイン'],
    ['katagaki/', '招待客リスト'],
    ['kamiza/', '席の配置'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tabName}`) })).toHaveAttribute('aria-selected', 'true');
  }
  await page.goto('sekifuda/');
  await expect(page.getByRole('radio', { name: '席札', exact: true })).toBeChecked();
  // 保存が無いときは、宴会・会議のページで宴会・会議のイベントになる
  await page.evaluate(() => localStorage.clear());
  await page.goto('kaigi/');
  await expect(page.getByRole('radio', { name: '会議室', exact: true })).toBeChecked();
  await page.evaluate(() => localStorage.clear());
  await page.goto('enkai/');
  await expect(page.getByRole('radio', { name: '長テーブル', exact: true })).toBeChecked();
});
