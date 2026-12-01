import { test, expect, answerAll, plan, expectNoHorizontalScroll } from './helpers';
import { TYPES } from '../src/data/types';

test('8. 図鑑の絞りこみ', async ({ page }) => {
  const res = await page.goto('/types/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('いきもの図鑑');
  await expect(page).toHaveTitle('いきもの図鑑（全タイプの特徴と相性）｜推し活いきもの診断');
  const items = page.locator('.zukan-list li');
  await expect(items).toHaveCount(12);
  const group = page.getByRole('group', { name: 'メイン成分で絞りこむ' });
  await group.getByRole('button', { name: '掘る' }).click();
  await expect(group.getByRole('button', { name: '掘る' })).toHaveAttribute('aria-pressed', 'true');
  await expect(items).toHaveCount(3);
  for (const tp of TYPES.filter((x) => x.main === 'dig')) await expect(page.locator('.zukan-list')).toContainText(tp.name);
  await group.getByRole('button', { name: 'すべて' }).click();
  await expect(items).toHaveCount(12);
  await expectNoHorizontalScroll(page);
  // 図鑑からタイプページへ
  await page.getByRole('link', { name: /祭壇ビーバー/ }).click();
  await expect(page).toHaveURL(/\/t\/buy-dig\/$/);
  // トップと 404 から図鑑へ行ける
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'いきもの図鑑を見る →' })).toHaveAttribute('href', '/types/');
  await page.goto('/nope/');
  await expect(page.getByRole('link', { name: 'いきもの図鑑を見る →' })).toBeVisible();
});

test('8. 前回の結果・履歴・前回とのちがい・履歴を消す', async ({ page }) => {
  await answerAll(page, plan('go', 'say'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('実況インコ');
  // 1 件だけでは履歴を出さない
  await expect(page.getByTestId('history')).toHaveCount(0);
  // ほかのいきものを見る
  const other = page.getByRole('navigation', { name: 'ほかのいきものを見る' });
  await expect(other.getByRole('link')).toHaveCount(3);

  // 2 回目: もう一度診断する → 確認なしで質問 1
  await page.getByRole('button', { name: 'もう一度診断する' }).click();
  await expect(page.locator('.q-no')).toHaveText('Q1');
  for (let i = 0; i < 12; i++) {
    const el = i < 7 ? 'say' : 'go';
    const { QUESTIONS } = await import('../src/data/questions');
    await expect(page.locator('.q-no')).toHaveText(`Q${i + 1}`);
    await page.getByRole('button', { name: QUESTIONS[i].choices.find((c) => c.el === el)!.text, exact: true }).click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('連れ出しイルカ');
  const hist = page.getByTestId('history');
  await expect(hist).toBeVisible();
  await expect(hist.locator('li')).toHaveCount(2);
  await expect(hist.locator('li').first()).toContainText('連れ出しイルカ');
  // 通う 58→42（−16）、叫ぶ 42→58（+16）
  await expect(page.getByTestId('history-diff')).toHaveText('通う −16 ポイント、叫ぶ +16 ポイント');

  // トップに前回の結果
  await page.goto('/');
  await expect(page.getByTestId('last-result')).toContainText('前回の結果: 連れ出しイルカ');
  // 新しいタブ相当（sessionStorage なし）でも履歴から本人表示で開ける
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.getByRole('link', { name: '結果を見る →' }).click();
  await expect(page).toHaveURL(/\/t\/say-go\/\?me=1$/);
  await expect(page.getByText('あなたの推し活タイプは…')).toBeVisible();
  await expect(page.getByRole('list', { name: '推し活の成分' })).toContainText('叫ぶ58%');

  // 履歴を消す
  await page.getByRole('button', { name: '履歴を消す' }).click();
  await expect(page.getByTestId('history')).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByTestId('last-result')).toHaveCount(0);
});
