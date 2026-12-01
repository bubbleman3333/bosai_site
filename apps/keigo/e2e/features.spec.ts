import { expect, test } from '@playwright/test';
import { fillSlots, open, pick, tab, watchExternal } from './helpers.ts';
import { SAMPLE_TEXT } from '../src/lib/check.ts';

test.describe('言い換え辞書', () => {
  test('検索: ひらがなで探せて件数が変わる。分類で絞り込み、コピーとお気に入り', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    const count = page.getByTestId('jisho-count');
    await expect(count).toContainText(/\d+ 件/);
    await page.getByTestId('jisho-q').fill('りょうかい');
    const first = page.getByTestId('entries').locator('> li').first();
    await expect(first.getByRole('heading', { level: 3 })).toHaveText('了解しました');
    await expect(first).toContainText('承知しました');
    await first.getByRole('button', { name: '了解しましたをコピー' }).click();
    await expect(page.getByTestId('toast')).toHaveText('コピーしました');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('言い換え: 承知しました／かしこまりました');
    await first.getByRole('button', { name: '了解しましたをお気に入りに入れる' }).click();
    await expect(first.getByRole('button', { name: '了解しましたをお気に入りに入れる' })).toHaveAttribute('aria-pressed', 'true');
    // 分類: 間違い（二重敬語）
    await page.getByTestId('jisho-q').fill('');
    await pick(page, '分類', '間違い');
    await expect(page.getByTestId('entries').locator('> li').first()).toContainText('二重敬語');
    await page.getByTestId('jisho-q').fill('おっしゃられる');
    await expect(page.getByTestId('entries').locator('> li').first()).toContainText('おっしゃる');
    // 見つからないとき
    await page.getByTestId('jisho-q').fill('ぜったいに無い言葉');
    await expect(count).toContainText('見つかりませんでした');
    // よく調べられる言葉のボタン
    await pick(page, '分類', 'すべて');
    await page.getByRole('button', { name: '御社', exact: true }).click();
    await expect(page.getByTestId('jisho-q')).toHaveValue('御社');
    await expect(page.getByTestId('entries').locator('> li').first()).toContainText('貴社');
    await tab(page, 'お気に入り・保存');
    await expect(page.getByTestId('favs').locator('> li')).toHaveCount(1);
  });

  test('キーボード: / で検索欄へ、1〜5 でタブ切り替え', async ({ page }) => {
    await open(page);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('3');
    await expect(page.getByRole('tab', { name: /^メール文例/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('/');
    await expect(page.getByRole('tab', { name: /^言い換え辞書/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('jisho-q')).toBeFocused();
    await page.keyboard.type('いく');
    await expect(page.getByTestId('entries').locator('> li').first()).toContainText('伺う');
  });

  test('もっと見る で続きを表示', async ({ page }) => {
    await open(page);
    const items = page.getByTestId('entries').locator('> li');
    await expect(items).toHaveCount(30);
    await page.getByRole('button', { name: /もっと見る/ }).click();
    await expect(items).toHaveCount(60);
  });
});

test.describe('文章チェック', () => {
  test('例文: 色をつけて一覧を出し、置き換えると消える。まとめて置き換え・文字数・保存', async ({ page }) => {
    await open(page, 'keigo-check/');
    await expect(page.getByRole('tab', { name: /^文章チェック/ })).toHaveAttribute('aria-selected', 'true');
    const input = page.getByTestId('check-input');
    await input.fill('部長がおっしゃられたとおり、会議には出れません。了解しました。');
    const list = page.getByTestId('findings');
    await expect(list.locator('> li')).toHaveCount(3);
    await expect(page.getByTestId('findings-hl').locator('mark.hl-warn')).toHaveCount(2);
    await expect(page.getByTestId('findings-hl').locator('mark.hl-info')).toHaveCount(1);
    await expect(list.locator('> li').first()).toContainText('二重敬語');
    await expect(page.getByTestId('count')).toContainText('31 文字');
    await list.getByRole('button', { name: '「おっしゃった」に置き換え' }).click();
    await expect(input).toHaveValue('部長がおっしゃったとおり、会議には出れません。了解しました。');
    await expect(list.locator('> li')).toHaveCount(2);
    await page.getByRole('button', { name: /まとめて最初の候補に置き換える/ }).click();
    await expect(input).toHaveValue('部長がおっしゃったとおり、会議には出られません。了解しました。');
    await list.getByRole('button', { name: '「承知しました」に置き換え' }).click();
    await expect(page.getByTestId('findings-ok')).toBeVisible();
    await page.getByRole('button', { name: /保存$/ }).click();
    await expect(page.getByTestId('toast')).toContainText('保存しました');
    // 入力中の文は再読み込みしても残る
    await page.reload();
    await expect(page.getByTestId('check-input')).toHaveValue('部長がおっしゃったとおり、会議には出られません。承知しました。');
    await tab(page, 'お気に入り・保存');
    await expect(page.getByTestId('drafts').locator('> li')).toHaveCount(1);
    // 保存した文をチェックで開く
    await page.getByTestId('check-input').count();
    await page.getByRole('button', { name: 'チェックで開く' }).click();
    await expect(page.getByRole('tab', { name: /^文章チェック/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('check-input')).toHaveValue('部長がおっしゃったとおり、会議には出られません。承知しました。');
  });

  test('例文を入れてみる: 各種の誤りに色がつき、注意書きがある', async ({ page }) => {
    await open(page);
    await tab(page, '文章チェック');
    await page.getByRole('button', { name: '例文を入れてみる' }).click();
    await expect(page.getByTestId('check-input')).toHaveValue(SAMPLE_TEXT);
    await expect(page.getByTestId('findings-summary')).toContainText('誤りの可能性');
    for (const k of ['二重敬語', '敬語の誤用', 'ら抜き言葉', '意味の誤用', '失礼になりやすい']) await expect(page.getByTestId('findings')).toContainText(k);
    await expect(page.locator('.check-result .notice')).toContainText('誤って指摘したり');
  });
});

test.describe('メール文例', () => {
  test('お礼・社外: 差し込み欄を入れると【】が消え、件名と本文をコピーできる。別の言い方・丁寧さ・相手で文が変わる', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, 'orei-mail/');
    await expect(page.getByRole('tab', { name: /^メール文例/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('group', { name: '目的', exact: true }).getByRole('radio', { name: 'お礼' })).toBeChecked();
    const body = page.getByTestId('mail-body');
    await expect(page.getByTestId('mail-missing')).toContainText('相手の会社名');
    await expect(body).toContainText('【相手の名前】');
    await fillSlots(page, { aiteKaisha: '株式会社サンプル', aiteName: '田中', youken: '新商品のお打ち合わせ', jibunKaisha: '株式会社テスト', jibunName: '山田' });
    await expect(page.getByTestId('mail-missing')).toHaveCount(0);
    await expect(body).not.toContainText('【');
    await expect(body).toContainText('株式会社サンプル\n田中様');
    await expect(page.getByTestId('mail-subject')).toHaveText('新商品のお打ち合わせのお礼');
    await page.getByTestId('copy-body').click();
    await expect(page.getByTestId('toast')).toHaveText('コピーしました');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.startsWith('株式会社サンプル\n田中様\n\nいつも大変お世話になっております。\n株式会社テストの山田です。')).toBe(true);
    expect(copied).toContain('新商品のお打ち合わせにお時間をいただき');
    await page.getByTestId('copy-all').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^件名: 新商品のお打ち合わせのお礼\n\n株式会社サンプル/);
    // 別の言い方
    await page.getByRole('button', { name: '件名を別の言い方にする' }).click();
    await expect(page.getByTestId('mail-subject')).toHaveText('【御礼】新商品のお打ち合わせについて');
    const before = await body.innerText();
    await page.getByRole('button', { name: '本文を別の言い方にする' }).click();
    await expect(body).not.toHaveText(before);
    // 丁寧さ
    await pick(page, '丁寧さ', 'とても丁寧');
    await expect(body).toContainText('平素より大変お世話になっております。');
    // 相手: 社内の上司 → お疲れ様です、敬称は「さん」
    await pick(page, '相手', '社内の上司');
    await expect(body).toContainText('お疲れ様です。');
    await expect(body).toContainText('田中さん');
    await expect(body).not.toContainText('株式会社サンプル');
    // 入力は再読み込みしても残る
    await page.reload();
    await expect(page.getByTestId('slot-jibunName')).toHaveValue('山田');
  });

  test('編集して仕上げる: 書きかえるとチェックが動き、保存できる。ほかの案・お気に入り', async ({ page }) => {
    await open(page, 'business-mail/');
    await expect(page.getByRole('group', { name: '目的', exact: true }).getByRole('radio', { name: '依頼' })).toBeChecked();
    await fillSlots(page, { aiteKaisha: 'A社', aiteName: '佐藤', youken: '見積書のご送付', nichiji: '12月10日', jibunKaisha: 'B社', jibunName: '山田' });
    const subject = await page.getByTestId('mail-subject').innerText();
    await page.getByTestId('mail-more').click();
    await expect(page.getByTestId('mail-subject')).not.toHaveText(subject);
    await page.getByRole('button', { name: '依頼のメールをお気に入りに入れる' }).click();
    await page.getByTestId('mail-edit').click();
    const ed = page.getByTestId('mail-editor');
    await expect(ed).toBeFocused();
    await expect(ed).toHaveValue(/^件名: /);
    await expect(page.getByTestId('editor-findings-ok')).toBeVisible();
    await ed.fill('佐藤様\n\n資料を拝見させていただきました。了解しました。');
    await expect(page.getByTestId('editor-findings')).toContainText('二重敬語');
    await expect(page.getByTestId('editor-count')).toContainText('26 文字');
    await page.getByRole('button', { name: /保存$/ }).click();
    await tab(page, 'お気に入り・保存');
    await expect(page.getByTestId('drafts').locator('> li')).toHaveCount(1);
    await expect(page.getByTestId('drafts')).toContainText('拝見させていただきました');
    await expect(page.getByTestId('favs')).toContainText('件名: ');
  });

  test('目的をすべて切り替えられ、用件の欄の名前が目的に合わせて変わる', async ({ page }) => {
    await open(page);
    await tab(page, 'メール文例');
    for (const [p, label] of [
      ['お詫び', '何についてのお詫びか'],
      ['催促', '何の件か'],
      ['日程調整', '何の打ち合わせか'],
      ['お断り', '何を断るか'],
      ['退職の挨拶', '後任・引き継ぎ先'],
      ['異動の挨拶', '異動先'],
      ['年末の挨拶', '今年お世話になった仕事'],
      ['年始の挨拶', '今年も続く仕事'],
    ]) {
      await pick(page, '目的', p);
      await expect(page.getByLabel(label, { exact: true })).toBeVisible();
      await expect(page.getByTestId('mail-preview')).toContainText(`${p}のメール`);
    }
  });
});

test.describe('クッション言葉・挨拶', () => {
  test('クッション言葉を場面で絞り込み、時候の挨拶は今月（12 月）から始まって月を変えられる', async ({ page }) => {
    await open(page, 'cushion-kotoba/');
    await expect(page.getByRole('tab', { name: /^クッション言葉・挨拶/ })).toHaveAttribute('aria-selected', 'true');
    await pick(page, '場面', '断り');
    const list = page.getByTestId('phrase-list').locator('> li');
    for (const t of await list.allInnerTexts()) expect(t).toContain('断り');
    await pick(page, '種類', '結び（締め）');
    await expect(page.getByTestId('phrase-list')).toContainText('何卒よろしくお願い申し上げます。');
    await pick(page, '種類', '時候の挨拶');
    await expect(page.getByTestId('jikou-month')).toHaveValue('12');
    await expect(page.getByTestId('jikou')).toContainText('師走の候、貴社ますますご清栄のこととお慶び申し上げます。');
    await page.getByTestId('jikou-month').selectOption('4');
    await expect(page.getByTestId('jikou')).toContainText('陽春の候');
  });

  test('ランディングで種類が選ばれた状態で開く（/musubi/ → 結び、/jikou-aisatsu/ → 時候の挨拶）', async ({ page }) => {
    await open(page, 'musubi/');
    await expect(page.getByRole('radio', { name: '結び（締め）' })).toBeChecked();
    await open(page, 'jikou-aisatsu/');
    await expect(page.getByRole('radio', { name: '時候の挨拶' })).toBeChecked();
  });
});

test('設定: ダークモードに切り替えて保存、すべて消す', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /設定/ }).click();
  await pick(page, '画面の色', 'ダーク');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /設定/ }).click();
  await page.getByRole('button', { name: '保存した内容をすべて消す' }).click();
  await expect(page.getByRole('dialog')).toContainText('すべて消しました');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('外部への通信が 0 件（全タブを操作しても）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await open(page);
  await page.getByTestId('jisho-q').fill('拝見');
  await tab(page, '文章チェック');
  await page.getByTestId('check-input').fill(SAMPLE_TEXT);
  await tab(page, 'メール文例');
  await fillSlots(page, { aiteName: '田中', jibunName: '山田' });
  await tab(page, 'クッション言葉・挨拶');
  await pick(page, '種類', '時候の挨拶');
  await tab(page, 'お気に入り・保存');
  for (const p of ['iikae/', 'owabi-mail/', 'jikou-aisatsu/', 'terms/']) await page.goto(p);
  await page.waitForLoadState('networkidle');
  expect(ext).toEqual([]);
});
