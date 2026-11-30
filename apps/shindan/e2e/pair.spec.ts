import { readFileSync } from 'node:fs';
import { test, expect, choose, plan, pngSize, SITE } from './helpers';

test('7. /?with= からの診断 → 結果上部のカード → 相性ページ', async ({ page }) => {
  await page.goto('/?with=go-say');
  await expect(page.getByTestId('invite-banner')).toHaveText('【実況インコ】さんから相性診断のおさそいが届いています');
  await page.getByRole('button', { name: '診断スタート' }).first().click();
  const p = plan('buy', 'dig');
  for (let i = 0; i < 12; i++) await choose(page, i, p[i]);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('祭壇ビーバー');
  const card = page.getByRole('link', { name: '実況インコさんとの相性を見る →' });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page).toHaveURL(/\/pair\/go-say_buy-dig\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('実況インコ × 祭壇ビーバーの相性');
  await expect(page.getByTestId('pair-percent')).toHaveText('72%');
  await expect(page.getByTestId('pair-label')).toHaveText('正反対だから、補いあう');
  await expect(page.getByText('物販も現場も、役割分担で全部まわる 1 日を。')).toBeVisible();
  await expect(page.getByText('相性は娯楽としての目安です')).toBeVisible();
  const x = new URL((await page.getByRole('link', { name: 'X で共有' }).getAttribute('href'))!);
  expect(x.searchParams.get('text')).toBe('【実況インコ】×【祭壇ビーバー】の相性は 72%「正反対だから、補いあう」');
  expect(x.searchParams.get('url')).toBe(`${SITE}/pair/go-say_buy-dig/`);
  // 相性カード
  const btn = page.getByRole('button', { name: '画像をダウンロード' });
  await expect(btn).toBeEnabled();
  const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()]);
  expect(pngSize(readFileSync((await dl.path())!))).toEqual({ width: 1080, height: 1350 });
  const events = await page.evaluate(() => window.dataLayer!.map((e) => e.event));
  for (const ev of ['pair_invite_open', 'view_pair', 'pair_card_download']) expect(events).toContain(ev);
});

test('7. 不正な with は無視して通常のトップ', async ({ page }) => {
  await page.goto('/?with=nope-nope');
  await expect(page.getByTestId('invite-banner')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '診断スタート' }).first()).toBeVisible();
});

test('7. 逆順 URL は正規形に直る・同じタイプ同士も有効・静的ページは noindex', async ({ page }) => {
  const res = await page.goto('/pair/buy-dig_go-say/');
  // 逆順の静的ファイルは無いので 404.html（またはフォールバック）から描画して正規形へ
  await expect(page).toHaveURL(/\/pair\/go-say_buy-dig\/$/);
  await expect(page.getByTestId('pair-percent')).toHaveText('72%');
  void res;
  const r2 = await page.goto('/pair/dig-say_dig-say/');
  expect(r2?.status()).toBe(200);
  await expect(page.getByTestId('pair-label')).toHaveText('ふたごの 2 人');
  await expect(page.getByTestId('pair-percent')).toHaveText('88%');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}/og/pair.png`);
});

test('7. 結果のチップから相手を選んで相性ページへ・おさそいリンク', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '診断スタート' }).first().click();
  const p = plan('go', 'say');
  for (let i = 0; i < 12; i++) await choose(page, i, p[i]);
  const invite = page.getByTestId('pair-invite');
  const xHref = await invite.getByRole('link', { name: 'X でさそう' }).getAttribute('href');
  const xu = new URL(xHref!);
  expect(xu.searchParams.get('url')).toBe(`${SITE}/?with=go-say`);
  expect(xu.searchParams.get('text')).toBe('わたしは【実況インコ】でした。あなたは何のいきもの？ 相性みてみよ！');
  await invite.getByRole('link', { name: '連れ出しイルカ' }).click();
  await expect(page).toHaveURL(/\/pair\/go-say_say-go\/$/);
  await expect(page.getByTestId('pair-label')).toHaveText('最高の相棒');
  await expect(page.getByTestId('pair-percent')).toHaveText('100%');
});
