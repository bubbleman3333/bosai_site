import { expect, test } from '@playwright/test';
import { SLUGS, watchExternal } from './helpers.ts';

test('一覧 → 検索 → 記事 → 目次 → ツールへのリンク', async ({ page }) => {
  const ext = watchExternal(page);
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Dougubako ガイド' })).toBeVisible();
  const cards = page.locator('#articles .card');
  await expect(cards).toHaveCount(SLUGS.length);

  // 検索で絞りこむ
  await page.getByLabel('記事を探す').fill('消費税 端数');
  await expect(page.locator('#search-status')).toContainText('「消費税 端数」の記事');
  const visible = page.locator('#articles .card:visible');
  expect(await visible.count()).toBeGreaterThanOrEqual(1);
  expect(await visible.count()).toBeLessThan(SLUGS.length);
  await expect(visible.first()).toContainText('消費税');

  // 0 件
  await page.getByLabel('記事を探す').fill('zzzzqqq');
  await expect(page.locator('[data-empty]')).toBeVisible();

  // 送信すると URL に q が入り、読みこみ直しても絞りこまれたまま
  await page.getByLabel('記事を探す').fill('PDF 結合');
  await page.getByRole('button', { name: '検索' }).click();
  await expect(page).toHaveURL(/\?q=PDF\+%E7%B5%90%E5%90%88|\?q=PDF%20%E7%B5%90%E5%90%88/);
  await page.reload();
  await expect(page.getByLabel('記事を探す')).toHaveValue('PDF 結合');
  await expect(page.locator('#articles .card:visible').first()).toContainText('PDF');

  // 記事へ
  await page.goto('./');
  await page.getByRole('link', { name: /消費税の計算方法と端数処理/ }).first().click();
  await expect(page).toHaveURL(/\/bosai_site\/guide\/shohizei-keisan-hasu\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('消費税の計算方法');

  // パンくず
  const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
  await expect(crumbs.getByRole('link', { name: 'Dougubako ガイド' })).toHaveAttribute('href', '/bosai_site/guide/');
  await expect(crumbs.getByRole('link', { name: 'お金' })).toHaveAttribute('href', '/bosai_site/guide/category/okane/');

  // 目次: リンク先の見出しが実在し、クリックで移動する
  const toc = page.locator('.toc a');
  expect(await toc.count()).toBeGreaterThanOrEqual(5);
  for (const href of await toc.evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) {
    await expect(page.locator(href)).toHaveCount(1);
  }
  await page.locator('.toc a[href="#faq"]').click();
  await expect(page).toHaveURL(/#faq$/);
  await expect(page.locator('#faq')).toBeInViewport();

  // ツールへのリンク（カード）は同じサイトのツールのページ
  const cta = page.locator('.tool-cta__link').first();
  await expect(cta).toHaveAttribute('href', /^\/bosai_site\/sanyo\/[a-z-]*\/?$/);
  await expect(page.locator('.tool-box').first()).toHaveAttribute('href', '/bosai_site/sanyo/shohizei/');

  // 関連記事
  expect(await page.locator('.related .card').count()).toBeGreaterThanOrEqual(2);
  expect(ext).toEqual([]);
});

test('カテゴリ・タグ・フッター', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation', { name: 'カテゴリ' }).first().getByRole('link', { name: /画像と PDF/ }).click();
  await expect(page).toHaveURL(/category\/gazou-pdf\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('画像・PDF・QR コード');
  expect(await page.locator('.card').count()).toBeGreaterThanOrEqual(5);

  await page.locator('.card a').first().click();
  await page.locator('.tag-list a').first().click();
  await expect(page).toHaveURL(/\/tag\//);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('の記事');

  const footer = page.locator('.site-footer');
  await expect(footer.getByRole('link', { name: '無料ツールの入口（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
  await expect(footer.getByRole('link', { name: 'お問い合わせ（メール）' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await expect(page.locator('main')).toContainText('【運営者名】');
});

test('全記事: 外部への通信が 0 件で、H1・目次・FAQ・ツールのリンクがある', async ({ page }) => {
  test.setTimeout(120_000);
  const ext = watchExternal(page);
  for (const slug of SLUGS) {
    const res = await page.goto(`./${slug}/`);
    expect(res?.status(), slug).toBe(200);
    await expect(page.locator('h1'), slug).toHaveCount(1);
    await expect(page.locator('.toc'), slug).toBeVisible();
    expect(await page.locator('.faq__item').count(), slug).toBeGreaterThanOrEqual(2);
    expect(await page.locator('a[href^="/bosai_site/"]:not([href^="/bosai_site/guide/"])').count(), slug).toBeGreaterThanOrEqual(2);
  }
  expect(ext).toEqual([]);
});

test('存在しない URL は 404 ページ', async ({ page }) => {
  const res = await page.goto('./no-such-article/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('見つかりません');
});
