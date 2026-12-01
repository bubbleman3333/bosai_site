import { test, expect, answerAll, choose, plan, expectNoHorizontalScroll, SITE } from './helpers';
import { TYPES } from '../src/data/types';

test.describe('診断の完走', () => {
  test('1. トップ → 12 問 → 結果（タイプ名・成分 %・URL）', async ({ page }) => {
    await page.goto('/');
    await expectNoHorizontalScroll(page);
    await answerAll(page, plan('dig', 'say'));
    await expect(page).toHaveURL(/\/t\/dig-say\/\?me=1$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('深夜の考察コウモリ');
    await expect(page.getByText('あなたの推し活タイプは…')).toBeVisible();
    const bars = page.getByRole('list', { name: '推し活の成分' });
    await expect(bars).toContainText('掘る58%');
    await expect(bars).toContainText('叫ぶ42%');
    await expectNoHorizontalScroll(page);
  });

  test('2. キーボードのみで完走（Tab と Enter / Space）', async ({ page }) => {
    await page.goto('/');
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const t = await page.evaluate(() => document.activeElement?.textContent?.trim());
      if (t === '診断スタート') break;
    }
    await page.keyboard.press('Enter');
    for (let i = 0; i < 12; i++) {
      await expect(page.locator('.q-no')).toHaveText(`Q${i + 1}`);
      await expect(page.locator('.choice').first()).toBeFocused();
      for (let t = 0; t < i % 4; t++) await page.keyboard.press('Tab');
      await page.keyboard.press(i % 2 ? 'Space' : 'Enter');
    }
    await expect(page).toHaveURL(/\/t\/[a-z]+-[a-z]+\/\?me=1$/);
    await expect(page.getByText('あなたの推し活タイプは…')).toBeVisible();
  });

  test('3. 1 つ戻る・ブラウザの戻る/進む・再読みこみ', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '診断スタート' }).first().click();
    await choose(page, 0, 'go');
    await choose(page, 1, 'go');
    await page.getByRole('button', { name: '← 1 つ戻る' }).click();
    await expect(page.getByTestId('progress')).toHaveText('2/12');
    for (let i = 1; i < 12; i++) await choose(page, i, 'buy');
    await expect(page).toHaveURL(/\/t\/buy-go\/\?me=1$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('完全武装クジャク');

    await page.reload();
    await expect(page.getByText('あなたの推し活タイプは…')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('完全武装クジャク');

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: '診断スタート' }).first()).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('完全武装クジャク');
    await expect(page.getByText('あなたの推し活タイプは…')).toBeVisible();
  });

  test('5. シェアリンク（X・LINE）が正しく、me=1 をふくまない', async ({ page }) => {
    await answerAll(page, plan('go', 'say'));
    const x = await page.getByRole('link', { name: 'X で共有' }).getAttribute('href');
    const line = await page.getByRole('link', { name: 'LINE', exact: true }).getAttribute('href');
    expect(x).not.toContain('me%3D1');
    expect(line).not.toContain('me%3D1');
    const xu = new URL(x!);
    expect(xu.origin + xu.pathname).toBe('https://twitter.com/intent/tweet');
    expect(xu.searchParams.get('url')).toBe(`${SITE}/t/go-say/`);
    expect(xu.searchParams.get('hashtags')).toBe('推し活いきもの診断');
    expect(xu.searchParams.get('text')).toContain('【実況インコ】');
    expect(new URL(line!).searchParams.get('url')).toBe(`${SITE}/t/go-say/`);
  });
});

test.describe('タイプページ・404', () => {
  test('6. 12 タイプすべて直アクセスで訪問者表示と CTA', async ({ page }) => {
    for (const t of TYPES) {
      const res = await page.goto(`/t/${t.id}/`);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.name);
      await expect(page.getByText('あなたの推し活タイプは…')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'あなたも診断する' })).toHaveCount(2);
      await expect(page).toHaveTitle(`${t.name}の特徴とあるある｜推し活いきもの診断`);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}/og/${t.id}.png`);
    }
    await expectNoHorizontalScroll(page);
  });

  test('6. 未知の id と未知のパスは 404 表示', async ({ page }) => {
    await page.goto('/t/foo-bar/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ページが見つかりません');
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ページが見つかりません');
  });
});
