import { expect, test } from '@playwright/test';
import { open, pick, tab, watchExternal } from './helpers.ts';

test.describe('文例メーカー', () => {
  test('取引先: 改まった賀詞だけを 4 案提案し、どの案にも「去年」や句読点がない。ほかの案で入れかわる', async ({ page }) => {
    await open(page);
    await pick(page, '相手', '取引先');
    const list = page.getByTestId('proposals');
    await expect(list.locator('> li')).toHaveCount(4);
    const gashi = await list.locator('.gashi').allTextContents();
    for (const g of gashi) expect(g).toMatch(/^(謹賀新年|恭賀新年|謹んで)/);
    const all = await list.innerText();
    expect(all).not.toMatch(/去年|賀正|[、。]/);
    expect(all).toContain('令和九年　元旦');
    expect(all).toContain('貴社');
    const first = await list.locator('> li').first().innerText();
    await page.getByTestId('more').click();
    await expect(list.locator('> li').first()).not.toHaveText(first);
    await expect(list.locator('.proposal-no').first()).toHaveText('案 5');
  });

  test('上司 × カジュアル: 丁寧な文例にして案内する。友人 × カジュアル × 結婚: くだけた文に結婚の報告', async ({ page }) => {
    await open(page);
    await pick(page, 'トーン', 'カジュアル');
    await expect(page.getByTestId('notes')).toContainText('丁寧な文例を表示');
    await expect(page.getByRole('heading', { name: '提案（上司・丁寧）' })).toBeVisible();
    await pick(page, '相手', '友人');
    await pick(page, '近況', '結婚');
    await expect(page.getByRole('heading', { name: '提案（友人・カジュアル）' })).toBeVisible();
    await expect(page.getByTestId('proposals').locator('> li').first()).toContainText('結婚');
  });

  test('書きかえるとマナーをチェック（去年・句読点・新年あけまして）、文字数と行数、保存・コピー・お気に入り', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    const card = page.getByTestId('proposals').locator('> li').first();
    await card.getByRole('button', { name: '案 1を書きかえる' }).click();
    const ed = page.getByTestId('editor');
    await expect(ed).toBeFocused();
    await expect(page.getByTestId('checks')).toContainText('気になる点は見つかりませんでした');
    await ed.fill('新年あけましておめでとうございます\n去年は、お世話になりました。');
    const checks = page.getByTestId('checks');
    await expect(checks).toContainText('「昨年」または「旧年」');
    await expect(checks).toContainText('句読点');
    await expect(checks).toContainText('意味が重なります');
    await expect(page.getByTestId('count')).toContainText('31 文字');
    await page.getByRole('button', { name: '文面をコピー' }).click();
    await expect(page.getByTestId('toast')).toHaveText('コピーしました');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('去年は');
    await page.getByRole('button', { name: /保存$/ }).click();
    await expect(page.getByTestId('toast')).toContainText('保存しました');
    await card.getByRole('button', { name: '案 1をお気に入りに入れる' }).click();
    await expect(card.getByRole('button', { name: '案 1をお気に入りに入れる' })).toHaveAttribute('aria-pressed', 'true');
    await tab(page, 'お気に入り・保存');
    await expect(page.getByTestId('drafts').locator('> li')).toHaveCount(1);
    await expect(page.getByTestId('favs').locator('> li')).toHaveCount(1);
    // 再読み込みしても残る（端末に保存）
    await page.reload();
    await tab(page, 'お気に入り・保存');
    await expect(page.getByTestId('drafts')).toContainText('上司あて（案 1）');
    await page.getByRole('button', { name: 'お気に入り 1 を外す' }).click();
    await expect(page.getByTestId('favs')).toHaveCount(0);
  });

  test('ランディングの指定で相手が選ばれた状態で開く（/business/ → 取引先）', async ({ page }) => {
    await open(page, 'business/');
    await expect(page.getByRole('group', { name: '相手', exact: true }).getByRole('radio', { name: '取引先' })).toBeChecked();
  });
});

test('一言: カテゴリを切りかえてコピー', async ({ page }) => {
  await open(page, 'hitokoto/');
  await expect(page.getByRole('tab', { name: /^一言・添え書き/ })).toHaveAttribute('aria-selected', 'true');
  await pick(page, '相手・場面', '友人に');
  await expect(page.getByTestId('hitokoto-list')).toContainText('今年こそ一緒に旅行に行こうね');
  await page.getByRole('button', { name: '一言 1をコピー' }).click();
  await expect(page.getByTestId('toast')).not.toBeEmpty();
});

test('喪中はがき: 続柄・名前・月・年齢を入れると漢数字の文例になり、編集チェックでお祝いの言葉を注意', async ({ page }) => {
  await open(page, 'mochu/');
  await page.getByTestId('mochu-relative').selectOption('祖母');
  await page.getByTestId('mochu-name').fill('花');
  await page.getByTestId('mochu-month').selectOption('11');
  await page.getByTestId('mochu-age').fill('95');
  const list = page.getByTestId('special-list');
  await expect(list.locator('> li').first()).toContainText('本年十一月に祖母　花が九十五歳で永眠いたしました');
  await expect(list.locator('> li').first()).toContainText('令和八年十二月');
  await page.getByRole('radio', { name: '享年（享年八十八にて）' }).check();
  await expect(list.locator('> li').first()).toContainText('享年九十五にて');
  await page.getByRole('button', { name: '喪中はがきの文例 1を書きかえる' }).click();
  await page.getByTestId('editor').fill('あけましておめでとうございます');
  await expect(page.getByTestId('checks')).toContainText('お祝いの言葉は使いません');
  await pick(page, '種類', '寒中見舞い');
  await expect(list).toContainText('寒中お見舞い申し上げます');
  await pick(page, '種類', '年賀状じまい');
  await expect(list).toContainText('今後も変わらぬお付き合い');
});

test('宛名: 住所を漢数字にして縦書きのプレビュー。連名・会社あての御中', async ({ page }) => {
  await open(page, 'atena/');
  await page.getByTestId('atena-zip').fill('100-0001');
  await page.getByTestId('atena-addr1').fill('東京都千代田区千代田1-2-3');
  await page.getByTestId('atena-addr2').fill('さくらハイツ 101号室');
  await page.getByTestId('atena-sei').fill('山田');
  await page.getByTestId('atena-mei-0').fill('太郎');
  await page.getByTestId('add-person').click();
  await page.getByTestId('atena-mei-1').fill('花子');
  const h = page.getByTestId('hagaki');
  await expect(h).toContainText('東京都千代田区千代田一ー二ー三');
  await expect(h).toContainText('さくらハイツ　一〇一号室');
  await expect(page.getByTestId('hagaki-names').locator('p')).toHaveText(['山田　太郎様', '花子様']);
  expect(await h.locator('.addr').evaluate((e) => getComputedStyle(e).writingMode)).toBe('vertical-rl');
  const box = await h.boundingBox();
  expect(Math.abs(box!.height / box!.width - 1.48)).toBeLessThan(0.02);
  await pick(page, '区切り（1-2-3）', '一丁目二番三号');
  await expect(h).toContainText('千代田一丁目二番三号');
  await pick(page, '種類', '会社・団体あて');
  await page.getByTestId('atena-company').fill('㈱サンプル');
  await page.getByTestId('atena-dept').fill('営業部');
  await expect(h).toContainText('営業部　御中');
  await expect(page.locator('.atena')).toContainText('「株式会社」と正式に');
  await page.getByTestId('atena-person').fill('佐藤一郎');
  await page.getByTestId('atena-title').fill('部長');
  await expect(page.getByTestId('hagaki-names').locator('p')).toHaveText(['部長佐藤一郎様']);
  // 入力は残る（端末に保存）
  await page.reload();
  await expect(page.getByTestId('atena-person')).toHaveValue('佐藤一郎');
  // 印刷用の CSS: はがきだけが 100 × 148 mm で出る
  await page.emulateMedia({ media: 'print' });
  expect(await page.locator('.site-footer').evaluate((e) => getComputedStyle(e).display)).toBe('none');
  expect(await h.evaluate((e) => getComputedStyle(e).visibility)).toBe('visible');
});

test('便利情報: 元日に届く投函の目安まであと 26 日・日程・干支・お年玉・正月の日付', async ({ page }) => {
  await open(page, 'itsumade/');
  await expect(page.getByTestId('countdown')).toContainText('あと 26 日');
  const t = page.getByTestId('schedule-table');
  await expect(t).toContainText('2026 年 12 月 20 日（日）');
  await expect(t).toContainText('2026 年 12 月 27 日（日） まで');
  await expect(t).toContainText('85 円');
  await pick(page, '知りたいこと', '干支');
  await expect(page.getByTestId('eto-next')).toContainText('丁未（ひのとひつじ）');
  await page.getByTestId('eto-year').fill('1990');
  await expect(page.getByTestId('eto-year-result')).toContainText('庚午（かのえうま）');
  await page.getByTestId('eto-age').fill('35');
  await expect(page.getByTestId('eto-age-result')).toContainText('1991 年生まれ: 未');
  await page.getByRole('checkbox', { name: '今年の誕生日をもう迎えた' }).uncheck();
  await expect(page.getByTestId('eto-age-result')).toContainText('1990 年生まれ: 午');
  await expect(page.getByTestId('toshiotoko')).toContainText('2015 年生まれ（12 歳）');
  await pick(page, '知りたいこと', 'お年玉');
  await page.getByTestId('otoshidama-age').fill('8');
  await expect(page.getByTestId('otoshidama-result')).toContainText('小学 1〜3 年生: 1,000〜3,000 円');
  await expect(page.locator('.panel')).toContainText('一般的な目安');
  await pick(page, '知りたいこと', '正月の日付');
  await expect(page.getByTestId('shougatsu-table')).toContainText('1 月 11 日（月）成人の日');
});

test('外部への通信は 0 件（全タブを操作しても）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await open(page);
  await page.getByTestId('more').click();
  for (const name of ['一言・添え書き', 'じまい・喪中・寒中', '宛名', '年末年始の便利情報', 'お気に入り・保存', '文例メーカー']) await tab(page, name);
  await page.goto('atena/');
  await page.getByTestId('atena-addr1').fill('東京都千代田区1-1');
  await page.goto('terms/');
  expect(ext).toEqual([]);
});

test('キーボード: 数字キーでタブ、矢印キーで前後のタブ。設定でダークモード', async ({ page }) => {
  await open(page);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('4');
  await expect(page.getByRole('tab', { name: /^宛名/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /^年末年始の便利情報/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: /設定/ }).click();
  await page.getByRole('dialog').getByRole('radio', { name: 'ダーク' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '閉じる' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
