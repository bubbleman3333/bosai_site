import { test, expect, SITE, expectNoHorizontalScroll } from './helpers';
import { OSHIKATSU_EN } from '../src/quizzes/oshikatsu/en';

test('12. 英語版の完走', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fandom Critter Quiz');
  await expect(page).toHaveTitle('Fandom Critter Quiz | What kind of fan creature are you?');
  await page.getByRole('button', { name: 'Start the quiz' }).first().click();
  for (let i = 0; i < 12; i++) {
    await expect(page.locator('.q-no')).toHaveText(`Q${i + 1}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(OSHIKATSU_EN.questions[i].text);
    const el = i < 7 ? 'buy' : 'dig';
    await page.getByRole('button', { name: OSHIKATSU_EN.questions[i].choices.find((c) => c.el === el)!.text, exact: true }).click();
  }
  await expect(page).toHaveURL(/\/en\/t\/buy-dig\/\?me=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shrine-Builder Beaver');
  await expect(page.getByText('Your fan type is...')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Fan elements' })).toContainText('Collect58%');
  const x = new URL((await page.getByRole('link', { name: 'Share on X' }).getAttribute('href'))!);
  expect(x.searchParams.get('url')).toBe(`${SITE}/en/t/buy-dig/`);
  expect(x.searchParams.get('hashtags')).toBe('FandomCritterQuiz');
  expect(x.searchParams.get('text')).toBe('My fan type is Shrine-Builder Beaver! Go 0% · Shout 0% · Dig 42% · Collect 58%');
  await expect(page.getByRole('button', { name: 'Download image' })).toBeEnabled();
  await expectNoHorizontalScroll(page);
  // 日本語へ切り替え（本人表示のまま）
  await page.getByRole('navigation', { name: 'Language' }).getByRole('link', { name: '日本語' }).click();
  await expect(page).toHaveURL(/\/t\/buy-dig\/\?me=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('祭壇ビーバー');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
});

test('12. 英語のタイプページ・図鑑・相性・404', async ({ page }) => {
  const res = await page.goto('/en/t/go-say/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Live-Report Parrot');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}/og/en/go-say.png`);
  await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute('href', `${SITE}/t/go-say/`);
  await expect(page.getByRole('button', { name: 'Take the quiz' })).toHaveCount(2);
  // 法務ページは日本語のみ（Japanese と添える）
  await expect(page.locator('footer').getByRole('link', { name: 'Terms (Japanese)' })).toHaveAttribute('href', '/terms/');
  await page.goto('/en/types/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Critter Guide');
  await page.getByRole('group', { name: 'Filter by main element' }).getByRole('button', { name: 'Collect' }).click();
  await expect(page.locator('.zukan-list li')).toHaveCount(3);
  await page.goto('/en/pair/buy-dig_go-say/');
  await expect(page).toHaveURL(/\/en\/pair\/go-say_buy-dig\/$/);
  await expect(page.getByTestId('pair-label')).toHaveText('Opposites Who Complete Each Other');
  await expect(page.getByRole('button', { name: 'Download image' })).toBeEnabled();
  await page.goto('/en/nope/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});
