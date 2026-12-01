import { expect, test } from '@playwright/test';
import { level, open, setSeed, solveExpr, topic } from './helpers.ts';

test('採点モード: 画面で解いて自動採点。タイマー・連続日数・苦手・まちがえた問題をもう一度', async ({ page }) => {
  await open(page);
  await topic(page, '九九');
  await page.getByLabel('問題数').selectOption('10');
  await setSeed(page, 'solve1');
  await page.getByTestId('solve-start').click();
  const solve = page.getByTestId('solve');
  await expect(solve).toBeVisible();
  await expect(solve.getByText('0/10 問 入力ずみ')).toBeVisible();
  const items = solve.locator('.s-q');
  await expect(items).toHaveCount(10);
  // 1 問目の入力欄にフォーカス。Enter で次へ
  const inputs = solve.locator('input.ans-in');
  await expect(inputs.first()).toBeFocused();
  const answers: string[] = [];
  for (let i = 0; i < 10; i++) answers.push(solveExpr((await items.nth(i).locator('.expr').textContent())!));
  for (let i = 0; i < 9; i++) {
    await page.keyboard.type(i === 2 ? String(Number(answers[i]) + 1) : answers[i]);
    await page.keyboard.press('Enter');
    await expect(inputs.nth(i + 1)).toBeFocused();
  }
  await expect(solve.getByText('9/10 問 入力ずみ')).toBeVisible();
  // 最後の欄で Enter → 答え合わせ（全角数字でも正解）
  await page.keyboard.type(answers[9].replace(/\d/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0)));
  await page.keyboard.press('Enter');
  const res = page.getByTestId('solve-result');
  await expect(res.getByRole('heading')).toHaveText('9 / 10 問 正解');
  await expect(res).toContainText('タイム');
  await expect(res).toContainText('1 日連続');
  await expect(items.nth(2).locator('.mark')).toHaveText('×');
  await expect(items.nth(2).locator('.correct')).toContainText(answers[2]);
  await expect(items.nth(0).locator('.mark')).toHaveText('○');
  // まちがえた問題だけをもう一度
  await res.getByRole('button', { name: 'まちがえた 1 問をもう一度' }).click();
  await expect(solve.locator('.s-q')).toHaveCount(1);
  await solve.locator('input.ans-in').fill(answers[2]);
  await solve.getByRole('button', { name: '答え合わせ' }).first().click();
  await expect(page.getByTestId('solve-result').getByRole('heading')).toHaveText('🎉 ぜんぶ正解！');
  // プリントにもどると記録が出ている
  await solve.getByRole('button', { name: 'プリントにもどる' }).click();
  const rec = page.locator('#records');
  await expect(rec).toContainText('日連続');
  await expect(rec.locator('.recent li')).toHaveCount(2);
  await expect(rec.locator('.weak')).toContainText('のだん');
  // 解き直して正解したので「まちがえた問題」は空
  await expect(rec.getByRole('button', { name: /まちがえた問題を練習/ })).toHaveCount(0);
  // 記録は端末に保存される
  await page.reload();
  await expect(page.locator('#records .recent li')).toHaveCount(2);
});

test('採点モード: 分数・時計・わり算のあまり・大小の入力', async ({ page }) => {
  await open(page);
  // 分数（約分していない答えは ×）
  await topic(page, '分数');
  await level(page, 'frac-5a');
  await page.getByLabel('問題数').selectOption('5');
  await page.getByTestId('solve-start').click();
  const solve = page.getByTestId('solve');
  const fr = solve.locator('.s-q').first().locator('.fr').first();
  const n = Number(await fr.locator('.fr-n').textContent()), d = Number(await fr.locator('.fr-d').textContent());
  await solve.locator('input.ans-in').first().fill(`${n}/${d}`);
  await solve.getByRole('button', { name: '答え合わせ' }).first().click();
  await expect(solve.locator('.s-q').first().locator('.mark')).toHaveText('×');
  await solve.getByRole('button', { name: 'プリントにもどる' }).click();

  // 時計（時と分の 2 つの欄）
  await topic(page, '時計');
  await level(page, 'clock-2a');
  await page.getByTestId('solve-start').click();
  const c = solve.locator('.s-q').first();
  const h = await c.locator('svg.clock').getAttribute('data-h');
  const m = await c.locator('svg.clock').getAttribute('data-m');
  await c.getByLabel('(1) の答え（時）').fill(h!);
  await c.getByLabel('(1) の答え（分）').fill(m!);
  await solve.getByRole('button', { name: '答え合わせ' }).first().click();
  await expect(c.locator('.mark')).toHaveText('○');
  await solve.getByRole('button', { name: 'プリントにもどる' }).click();

  // わり算のあまり
  await topic(page, 'わり算');
  await level(page, 'div-k1');
  await page.getByTestId('solve-start').click();
  const dq = solve.locator('.s-q').first();
  const [, a, b] = (await dq.locator('.expr').textContent())!.match(/(\d+)÷(\d+)/)!;
  await dq.getByLabel('(1) の答え（1 つめ）').fill(String(Math.floor(+a / +b)));
  await dq.getByLabel('(1) の答え（あまり）').fill(String(+a % +b));
  await solve.getByRole('button', { name: '答え合わせ' }).first().click();
  await expect(dq.locator('.mark')).toHaveText('○');
  await solve.getByRole('button', { name: 'プリントにもどる' }).click();

  // 大小（ボタンで入れる）
  await topic(page, '大小');
  await page.getByTestId('solve-start').click();
  const cq = solve.locator('.s-q').first();
  const [x, y] = (await cq.locator('.num').allTextContents()).map((t) => Number(t.replace(/,/g, '')));
  const sym = x > y ? '大なり' : x < y ? '小なり' : 'イコール';
  await cq.getByRole('button', { name: `(1) に ${sym}` }).click();
  await solve.getByRole('button', { name: '答え合わせ' }).first().click();
  await expect(cq.locator('.mark')).toHaveText('○');
});
