import { expect, test } from '@playwright/test';
import { NOW, level, open, setSeed, topic } from './helpers.ts';

test('設定 → プレビュー: 単元・レベル・問題数・答えのページが紙面に反映される', async ({ page }) => {
  await open(page);
  await topic(page, '九九');
  await level(page, 'kuku-67');
  await page.getByLabel('問題数').selectOption('12');
  const sheet = page.locator('.preview [data-testid=problem-sheet]');
  await expect(sheet).toHaveCount(1);
  await expect(sheet.locator('.sh-title')).toHaveText('九九　6・7のだん');
  const qs = sheet.locator('.q');
  await expect(qs).toHaveCount(12);
  for (const t of await qs.locator('.expr').allTextContents()) expect(t).toMatch(/^[67]×[1-9]=$/);
  // 答えのページ: 同じ並びで答えが入る
  const ans = page.locator('.preview [data-testid=answer-sheet]');
  await expect(ans).toHaveCount(1);
  await expect(ans.locator('.sh-ans-badge')).toHaveText('こたえ');
  const first = (await qs.first().locator('.expr').textContent())!.match(/(\d)×(\d)/)!;
  await expect(ans.locator('.q').first().locator('.ans')).toHaveText(String(+first[1] * +first[2]));
  // 答えのページを外す
  await page.getByLabel('答えのページをつける').uncheck();
  await expect(ans).toHaveCount(0);
  // 名前・日付の欄
  await expect(sheet.locator('.sh-name')).toContainText('なまえ');
  await page.getByLabel('名前・日付の欄').uncheck();
  await expect(sheet.locator('.sh-name')).toHaveCount(0);
  // 細かい設定を変えるとカスタム
  await page.getByRole('checkbox', { name: '9', exact: true }).check();
  await expect(page.getByText('いまは細かい設定で決めた「カスタム」です。')).toBeVisible();
});

test('たし算: くり上がりなし／ありの指定がプレビューの問題に反映される', async ({ page }) => {
  await open(page);
  await page.getByLabel('問題数').selectOption('50');
  for (const [lv, carry] of [['add-2b', false], ['add-2c', true]] as const) {
    await level(page, lv);
    const texts = await page.locator('.preview [data-testid=problem-sheet] .q .expr').allTextContents();
    expect(texts).toHaveLength(50);
    for (const t of texts) {
      const [, a, b] = t.match(/(\d+)\+(\d+)/)!;
      const c = +a[1] + +b[1] >= 10 || +a[0] + +b[0] + (+a[1] + +b[1] >= 10 ? 1 : 0) >= 10;
      expect(c, t).toBe(carry);
    }
  }
});

test('シード: 同じシードなら同じ問題、「新しい問題」で変わる、「今日の問題」は日付から', async ({ page }) => {
  await open(page);
  await setSeed(page, 'abc123');
  const read = () => page.locator('.preview [data-testid=problem-sheet] .q .expr').allTextContents();
  const a = await read();
  await page.getByRole('button', { name: '🔀 新しい問題' }).click();
  await expect.poll(read).not.toEqual(a);
  await setSeed(page, 'abc123');
  expect(await read()).toEqual(a);
  await page.getByRole('button', { name: '今日の問題' }).click();
  const day = `day-${NOW.getFullYear()}-12-01`;
  await expect(page.getByLabel('シード（同じシードなら同じ問題）')).toHaveValue(day);
  await expect(page.getByRole('button', { name: '今日の問題' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.preview .sh-foot').first()).toContainText(day);
  // 再読み込みしても設定が残る
  await page.reload();
  await expect(page.getByLabel('シード（同じシードなら同じ問題）')).toHaveValue(day);
});

test('共有 URL: 開くと同じプリントになる（設定は # の後ろ）', async ({ page, context }) => {
  await open(page);
  await topic(page, 'わり算');
  await level(page, 'div-k1');
  await setSeed(page, 'share9');
  const texts = await page.locator('.preview [data-testid=problem-sheet] .q .expr').allTextContents();
  await page.getByRole('button', { name: '🔗 共有' }).click();
  const url = await page.getByRole('dialog').getByLabel('共有 URL').inputValue();
  expect(url).toMatch(/\/bosai_site\/drill\/#s=[A-Za-z0-9_-]+$/);
  const p2 = await context.newPage();
  await p2.goto(url);
  await expect(p2.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(p2.getByRole('tab', { name: 'わり算', exact: true })).toHaveAttribute('aria-selected', 'true');
  expect(await p2.locator('.preview [data-testid=problem-sheet] .q .expr').allTextContents()).toEqual(texts);
});

test('お気に入りの設定: 保存して、あとで呼び出せる', async ({ page }) => {
  await open(page);
  await topic(page, '時計');
  await level(page, 'clock-2a');
  await page.getByLabel('問題数').selectOption('10');
  await page.getByLabel('名前をつけて保存').fill('朝の時計');
  await page.getByRole('button', { name: '☆ 保存' }).click();
  await expect(page.getByRole('status')).toContainText('「朝の時計」を保存しました');
  await topic(page, 'たし算');
  await page.getByLabel('問題数').selectOption('30');
  await page.reload();
  await page.getByRole('button', { name: '朝の時計', exact: true }).click();
  await expect(page.getByRole('tab', { name: '時計', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('問題数')).toHaveValue('10');
  await expect(page.locator('.preview [data-testid=problem-sheet] svg.clock')).toHaveCount(10);
  await page.getByRole('button', { name: '「朝の時計」を消す' }).click();
  await expect(page.getByRole('button', { name: '朝の時計', exact: true })).toHaveCount(0);
});

test('キーボード操作: N で新しい問題、? で一覧、矢印でタブ', async ({ page }) => {
  await open(page);
  const seed = await page.getByLabel('シード（同じシードなら同じ問題）').inputValue();
  await page.locator('.pv-info').click();
  await page.keyboard.press('n');
  await expect(page.getByLabel('シード（同じシードなら同じ問題）')).not.toHaveValue(seed);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('tab', { name: 'たし算', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'ひき算', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'ひき算', exact: true })).toBeFocused();
});

test('ダークモード: 画面は暗く、紙面は白いまま', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe('rgb(255, 255, 255)');
  const sheetBg = await page.locator('.preview .sheet').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(sheetBg).toBe('rgb(255, 255, 255)');
  // 切り替えボタン（自動 → ダーク → ライト）
  await page.getByRole('button', { name: /画面の色/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /画面の色/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('漢字・ひらがなのマス目: 入力した文字がお手本と薄い字（なぞり書き）で並ぶ', async ({ page }) => {
  await open(page, 'kanji-masu/');
  await expect(page.getByRole('tab', { name: 'マス目', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByLabel('お手本にする文字（漢字・ひらがな・カタカナ）').fill('山川');
  await page.getByLabel('なぞり書きの数').selectOption('2');
  const sheet = page.locator('.preview [data-testid=masu-sheet]');
  await expect(sheet.locator('.masu-cell.model')).toHaveText(['山', '川']);
  await expect(sheet.locator('.masu-cell.trace')).toHaveText(['山', '山', '川', '川']);
  const color = await sheet.locator('.masu-cell.trace').first().evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe('rgb(201, 201, 201)');
  // マスの大きさ（20mm）
  await page.getByLabel('マスの大きさ').selectOption('20');
  await page.emulateMedia({ media: 'print' });
  const pb = (await page.locator('#print-root .masu-cell').first().boundingBox())!;
  expect(pb.width).toBeCloseTo(20 * (96 / 25.4), 0);
});

test('単位の換算: Hakaru へのリンク', async ({ page }) => {
  await open(page);
  await topic(page, '単位');
  await expect(page.getByRole('link', { name: 'Hakaru（単位・サイズの換算）' })).toHaveAttribute('href', '/bosai_site/hakaru/');
});

test('筆算: ひっ算にすると紙面が筆算の形になり、答えのページに答えの数字が入る', async ({ page }) => {
  await open(page, 'hissan/');
  await expect(page.getByRole('radio', { name: 'ひっ算' })).toBeChecked();
  const h = page.locator('.preview [data-testid=problem-sheet] [data-testid=hissan]');
  await expect(h.first()).toBeVisible();
  const rowsA = await page.locator('.preview [data-testid=answer-sheet] [data-testid=hissan]').first().locator('.h-row.ans').textContent();
  expect(rowsA!.trim()).toMatch(/^\d+$/);
  await page.getByRole('radio', { name: '横の式' }).check();
  await expect(h).toHaveCount(0);
});

test('広告枠は既定でオフ', async ({ page }) => {
  await open(page);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
  await expect(page.locator('script[src*="googlesyndication"]')).toHaveCount(0);
});
