import { expect, test } from '@playwright/test';
import { NOW, answer, createSchedule, importText, newPage, openHome, shareUrl, tab } from './helpers.ts';

test('候補日: テンプレートの時間帯・連続日の一括追加（曜日の絞り込み）・キーボード操作・外す', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: /会議・打ち合わせ/ }).click();
  await expect(page.getByLabel('タイトル')).toHaveValue('打ち合わせの日程調整');
  // カレンダーをキーボードで: 今日（12/1）から → で 12/2、Enter で追加
  const today = page.getByRole('button', { name: /^12月1日/ });
  await today.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: /^12月2日/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cand-list li')).toHaveText(['12/2（水） 10:00〜11:00×']);
  // PageDown で翌月へ
  await page.keyboard.press('PageDown');
  await expect(page.locator('.cal-title')).toHaveText('2026年12月');
  await expect(page.getByRole('button', { name: /^12月30日/ })).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(page.locator('.cal-title')).toHaveText('2027年1月');
  // 連続日: 12/7〜12/20 の金土だけ、夜の時間帯
  await page.getByRole('button', { name: '夜', exact: true }).click();
  await page.locator('summary', { hasText: '連続した日をまとめて追加' }).click();
  await page.getByLabel('はじめ').fill('2026-12-07');
  await page.getByLabel('おわり').fill('2026-12-20');
  await page.getByRole('button', { name: '金土' }).click();
  await page.getByRole('button', { name: 'この期間を候補に追加' }).click();
  await expect(page.getByRole('status')).toContainText('4 件の候補を追加しました');
  await expect(page.locator('.cand-list li')).toHaveCount(5);
  await expect(page.locator('.cand-list li').nth(1)).toContainText('12/11（金） 19:00〜21:00');
  // 同じ日に別の時間帯も入れられる（12/11 の午前）
  await page.getByRole('button', { name: '前の月' }).click();
  await page.getByRole('button', { name: '午前', exact: true }).click();
  await page.getByRole('button', { name: /^12月11日/ }).click();
  await expect(page.getByRole('button', { name: /^12月11日.*候補 2 件/ })).toBeVisible();
  await page.getByRole('button', { name: '12/2（水） 10:00〜11:00 を外す' }).click();
  await expect(page.locator('.cand-list li')).toHaveCount(5);
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  await shareUrl(page);
  await expect(page.locator('.ev-summary')).toContainText('打ち合わせの日程調整');
});

test('入力エラー: タイトルなし・候補なし', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: '＋ イベントを作る' }).click();
  await page.getByLabel('タイトル').fill('');
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  await expect(page.getByRole('alert')).toHaveText('タイトルを入れてください');
  await page.getByLabel('タイトル').fill('テスト');
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  await expect(page.getByRole('alert')).toContainText('候補日を 1 つ以上選んでください');
  // 参加者側: 名前なし・○△× なし
  await page.getByRole('button', { name: /^12月5日/ }).click();
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  const url = await shareUrl(page);
  await page.goto(url);
  await page.getByRole('button', { name: '回答する' }).click();
  await expect(page.getByRole('alert')).toHaveText('名前を入れてください');
  await page.getByLabel('お名前').fill('X');
  await page.getByRole('button', { name: '回答する' }).click();
  await expect(page.getByRole('alert')).toHaveText('候補に ○△× をつけてください');
});

test('編集で候補を変えても回答は日時で引き継ぎ、古い URL からの回答も付け替えて取り込む', async ({ page, browser }) => {
  const url = await createSchedule(page, '定例会', [10, 11, 12]);
  const p = await newPage(browser, []);
  const a = await answer(p, url, '佐藤', { '12/10（木）': '○', '12/11（金）': '×', '12/12（土）': '△' });
  const late = await answer(await newPage(browser, []), url, '鈴木', { '12/10（木）': '×', '12/11（金）': '○', '12/12（土）': '○' });
  await importText(page, a.code);
  // 12/10 を外して 12/14 を足す
  await page.getByRole('button', { name: '編集' }).click();
  await page.getByRole('button', { name: /12\/10（木）.* を外す/ }).click();
  await page.getByRole('button', { name: /^12月14日/ }).click();
  await page.getByRole('button', { name: '保存する' }).click();
  await expect(page.getByRole('status')).toContainText('保存しました');
  const url2 = await shareUrl(page);
  expect(url2).not.toBe(url);
  await tab(page, '集計');
  const row = page.getByTestId('tally-table').locator('tbody tr').filter({ hasText: '佐藤' });
  await expect(row.locator('td.mk')).toHaveText(['×', '△', '－']);
  // 古い URL で回答した鈴木さんも、新しい候補に付け替えて取り込める
  await importText(page, late.message);
  await expect(page.locator('.merge-result')).toContainText('1 人を追加');
  await tab(page, '集計');
  await expect(page.getByTestId('tally-table').locator('tbody tr').filter({ hasText: '鈴木' }).locator('td.mk')).toHaveText(['○', '○', '－']);
});

test('複製・削除・決定日から出欠確認を作る・リマインド・印刷用の一覧', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'サンプルで試す' }).click();
  await expect(page.getByRole('tab', { name: /集計/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('tally-table').locator('tbody tr')).toHaveCount(5);
  // 参加者タブ: サンプルは 7 人の名簿 → 渡辺・山本がまだ
  await tab(page, '参加者');
  await expect(page.getByTestId('unanswered')).toHaveText('渡辺山本');
  // 印刷: print のときだけ一覧が出る
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-only table tbody tr')).toHaveCount(5);
  await expect(page.locator('.tabs')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('.print-only')).toBeHidden();
  // 決定 → 出欠確認を作る
  await tab(page, '決定');
  await page.locator('.decide-list label').first().click();
  await page.getByRole('button', { name: 'この日で出欠確認を作る' }).click();
  await expect(page.locator('.ev-summary .kind-badge')).toHaveText('出欠確認');
  await expect(page.locator('.ev-summary h2')).toHaveText('【サンプル】忘年会');
  // 複製
  await page.getByRole('button', { name: '複製' }).click();
  await expect(page.getByLabel('タイトル')).toHaveValue('【サンプル】忘年会（コピー）');
  await page.getByRole('button', { name: '保存する' }).click();
  await page.getByRole('button', { name: /ホーム/ }).click();
  await expect(page.locator('.ev-list .ev-item')).toHaveCount(3);
  // 削除
  await page.locator('.ev-item', { hasText: '（コピー）' }).click();
  await page.getByRole('button', { name: '削除' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '削除する' }).click();
  await expect(page.getByRole('status')).toContainText('イベントを削除しました');
  await expect(page.locator('.ev-list .ev-item')).toHaveCount(2);
});

test('回答の履歴: 参加者の端末に残り、ホームから開き直して修正できる', async ({ page, browser }) => {
  const url = await createSchedule(page, '読書会', [20]);
  const p = await newPage(browser, []);
  await answer(p, url, '田中', { '12/20（日）': '○' });
  await p.goto(url.split('#')[0]);
  await expect(p.locator('.ev-list').last()).toContainText('読書会');
  await p.locator('.ev-item', { hasText: '読書会' }).click();
  await expect(p.getByRole('heading', { name: '回答できました。幹事さんに送ってください' })).toBeVisible();
  await p.getByRole('button', { name: '回答を修正する' }).click();
  await expect(p.getByLabel('お名前')).toHaveValue('田中');
  await expect(p.getByRole('radio', { name: /12\/20.*○ 参加できる/ })).toBeChecked();
});

test('壊れた URL・イベント URL を取り込み欄に貼ったとき', async ({ page }) => {
  await openHome(page);
  await page.goto('./#e=HB1.zAAAA');
  await expect(page.getByRole('alert')).toContainText('イベントの URL を読み込めませんでした');
  const url = await createSchedule(page, '確認', [3]);
  await importText(page, url);
  await expect(page.getByRole('status')).toContainText('これはイベントの URL です');
  await importText(page, 'こんにちは');
  await expect(page.getByRole('status')).toContainText('回答コード（HB1. で始まる文字）が見つかりませんでした');
});

test('無料版はイベント 10 件まで。11 件目で Pro の案内', async ({ page }) => {
  await openHome(page);
  for (let i = 0; i < 10; i++) {
    await page.getByRole('button', { name: /サンプルで試す/ }).first().click();
    await page.getByRole('button', { name: /ホーム/ }).click();
  }
  await expect(page.locator('.ev-list .ev-item')).toHaveCount(10);
  await page.getByRole('button', { name: '＋ イベントを作る' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('無料版で保存できるイベントは 10 件までです');
  await expect(dlg.getByRole('link', { name: '事前登録（メール）' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
});

test('ダークモード・初回ガイド・キーボードショートカット', async ({ page }) => {
  await openHome(page);
  await expect(page.getByRole('heading', { name: /はじめての方へ/ })).toBeVisible();
  await page.getByRole('button', { name: '閉じる' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: /はじめての方へ/ })).toHaveCount(0);
  await page.getByRole('radio', { name: 'ダーク' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(21, 23, 28)');
  // ? で一覧、N で作成
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toContainText('キーボード操作');
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  await expect(page.getByRole('heading', { name: 'イベントを作る' })).toBeVisible();
  // Alt+数字でタブ
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプルで試す' }).click();
  await expect(page.getByRole('tab', { name: /集計/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Alt+1');
  await expect(page.getByRole('tab', { name: /共有/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: /共有/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /取り込み/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /取り込み/ })).toBeFocused();
});

test('ランディングページから作るとテンプレートが選ばれている', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  for (const [path, tpl, title] of [
    ['pta/', 'PTA・保護者会', 'PTA 役員会の日程調整'],
    ['shukketsu/', '出欠確認', '出欠確認'],
    ['bounenkai/', '忘年会・新年会', '忘年会の日程調整'],
  ]) {
    await page.goto(path);
    await page.getByRole('button', { name: '＋ イベントを作る' }).click();
    await expect(page.getByRole('radio', { name: tpl, exact: true })).toBeChecked();
    await expect(page.getByLabel('タイトル')).toHaveValue(title);
  }
  // ランディングで作っても共有 URL はアプリのトップ
  await page.getByRole('button', { name: /^12月24日/ }).click();
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  expect(await shareUrl(page)).toMatch(/\/bosai_site\/hiroba\/#e=/);
});

test('スマホ幅で横にはみ出さない（集計表は表の中でスクロール）', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openHome(page);
  await page.getByRole('button', { name: 'サンプルで試す' }).click();
  for (const t of ['集計', '共有', '取り込み', '参加者', '決定']) {
    await tab(page, t);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, t).toBeLessThanOrEqual(0);
  }
  await page.goto('./?v=new');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
