import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALL_PATHS, CATEGORY_PATHS, watchExternal } from './helpers.ts';

test.describe('検索', () => {
  test('「pdf」→ PDF を作れるツールと用途別ページへのリンクが出る', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('やりたいことで探す').fill('pdf');
    await expect(page.getByRole('status')).toContainText('件見つかりました');
    const results = page.getByRole('list', { name: '検索結果' });
    await expect(results.getByRole('link', { name: /請求書の作成/ })).toHaveAttribute('href', '/bosai_site/freelance-docs/seikyusho/');
    await expect(results.getByRole('link', { name: /印刷用 QR コード作成/ })).toHaveAttribute('href', '/bosai_site/qrin/insatsu/');
    await expect(results.getByRole('link', { name: /^ツール Tojiru/ })).toHaveAttribute('href', '/bosai_site/tojiru/');
    await expect(page).toHaveURL(/\?q=pdf$/);
  });

  test('「税込」→ Enter で 1 件目の用途別ページへ移動する', async ({ page }) => {
    await page.goto('./');
    const input = page.getByLabel('やりたいことで探す');
    await input.fill('税込');
    const first = page.getByRole('list', { name: '検索結果' }).getByRole('link').first();
    await expect(first).toHaveAttribute('href', /^\/bosai_site\/sanyo\/(zeikomi-zeinuki|shohizei)\/$/);
    const href = await first.getAttribute('href');
    await input.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test('「qr」→ ↓キーで結果に移り、QR コードのツールが先頭', async ({ page }) => {
    await page.goto('./');
    const input = page.getByLabel('やりたいことで探す');
    await input.fill('qr');
    await input.press('ArrowDown');
    const focused = page.locator('a.hit:focus');
    await expect(focused).toHaveAttribute('href', '/bosai_site/qrin/');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('a.hit:focus')).toHaveAttribute('href', /^\/bosai_site\/qrin\/.+/);
    await page.keyboard.press('Escape');
    await expect(input).toBeFocused();
    await input.press('Escape');
    await expect(input).toHaveValue('');
    await expect(page.getByRole('list', { name: '検索結果' })).toHaveCount(0);
  });

  test('?q= で開くと検索した状態、見つからないときはカテゴリを案内', async ({ page }) => {
    await page.goto('./?q=' + encodeURIComponent('年齢'));
    await expect(page.getByLabel('やりたいことで探す')).toHaveValue('年齢');
    await expect(page.getByRole('list', { name: '検索結果' }).getByRole('link').first()).toHaveAttribute('href', '/bosai_site/hizuke/nenrei/');
    await page.getByLabel('やりたいことで探す').fill('zzzzqqq');
    await expect(page.getByRole('status')).toContainText('見つかりませんでした');
    await expect(page.locator('.no-hit').getByRole('link', { name: 'お金のツール' })).toHaveAttribute('href', '/bosai_site/tools/okane/');
  });

  test('「よく探されている言葉」を押すとその場で検索する', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: '割り勘', exact: true }).click();
    await expect(page.getByLabel('やりたいことで探す')).toHaveValue('割り勘');
    await expect(page.getByRole('list', { name: '検索結果' }).getByRole('link', { name: /割り勘の計算/ })).toBeVisible();
  });

  test('カテゴリページにも検索がある', async ({ page }) => {
    await page.goto('./kurashi/');
    await page.getByLabel('ツールを探す').fill('wifi');
    await expect(page.getByRole('list', { name: '検索結果' }).getByRole('link').first()).toHaveAttribute('href', '/bosai_site/qrin/wifi/');
  });
});

test.describe('カテゴリページ', () => {
  for (const path of CATEGORY_PATHS) {
    test(`${path}: 見出し・パンくず・現在地・ツールへのリンク`, async ({ page }) => {
      await page.goto(`./${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link', { name: 'Dougubako' })).toHaveAttribute('href', '/bosai_site/tools/');
      await expect(page.getByRole('navigation', { name: 'カテゴリ', exact: true }).locator('[aria-current="page"]')).toHaveAttribute('href', `/bosai_site/tools/${path}`);
      expect(await page.locator('main article').count()).toBeGreaterThan(0);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://bubbleman3333.github.io/bosai_site/tools/${path}`);
    });
  }

  test('お金: 各ツールの用途別ページへ直接リンクしている', async ({ page }) => {
    await page.goto('./okane/');
    const sanyo = page.locator('article#sanyo');
    await expect(sanyo.getByRole('link', { name: '税込・税抜の計算' })).toHaveAttribute('href', '/bosai_site/sanyo/zeikomi-zeinuki/');
    await expect(page.locator('article#tatekae').getByRole('link', { name: '割り勘・立替の精算' })).toHaveAttribute('href', '/bosai_site/tatekae/');
    await expect(page.locator('article#tedori').getByRole('link', { name: 'メルカリの手数料計算' })).toHaveAttribute('href', '/bosai_site/tedori/mercari-tesuryo/');
    await expect(page.locator('article#tedori')).not.toContainText('近日公開');
    await expect(page.locator('article#tedori-ext')).toContainText('近日公開');
  });

  test('トップのカテゴリの見出しからカテゴリページへ移動できる', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: /画像と PDFのツールをすべて見る/ }).click();
    await expect(page).toHaveURL(/\/bosai_site\/tools\/gazou-pdf\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/画像と PDF のツール/);
  });
});

test.describe('お気に入り', () => {
  test('☆ で追加 → トップに並ぶ → 再読みこみ後も残る → 外せる', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByText('各ツールの ☆ を押すと')).toBeVisible();
    await page.getByRole('button', { name: 'Qrinをお気に入りに追加' }).first().click();
    // 同じツールの ☆ はページ内のどこでも同じ状態になる（Qrin は「画像と PDF」「仕事の書類」の両方に出る）
    await expect(page.locator('button.fav[data-fav="qrin"]')).toHaveCount(2);
    for (const b of await page.locator('button.fav[data-fav="qrin"]').all()) await expect(b).toHaveAttribute('aria-pressed', 'true');
    const favs = page.locator('#favs');
    await expect(favs.getByRole('link', { name: /QR コードの作成・読み取り/ })).toHaveAttribute('href', '/bosai_site/qrin/');

    // ほかのページの ☆ にも反映され、そこから追加したものも残る
    await page.goto('./desktop/');
    await page.getByRole('button', { name: 'Komadoをお気に入りに追加' }).click();
    await page.goto('./gazou-pdf/');
    await expect(page.getByRole('button', { name: 'Qrinをお気に入りから外す' })).toHaveAttribute('aria-pressed', 'true');

    await page.goto('./');
    await page.reload();
    const items = favs.locator('.fav-item');
    await expect(items).toHaveCount(2);
    await expect(items.nth(1)).toContainText('集中タイマーと作業記録');
    await expect(items.nth(1).getByRole('link')).toHaveAttribute('href', '/bosai_site/tools/desktop/#komado');

    await favs.getByRole('button', { name: 'Qrinをお気に入りから外す' }).click();
    await expect(items).toHaveCount(1);
    await expect(page.locator('button.fav[data-fav="qrin"]').first()).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('dougubako:v1:favs'))).toBe('["komado"]');
  });
});

test.describe('表示テーマ', () => {
  test('自動 → ライト → ダーク と切り替わり、再読みこみ後も残る', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./');
    const btn = page.locator('#theme-btn');
    await expect(btn).toContainText('自動');
    await btn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await btn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(15, 21, 19)');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(btn).toContainText('ダーク');
    await btn.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  });
});

test.describe('デスクトップアプリ', () => {
  const version = (id: string) => JSON.parse(readFileSync(resolve(import.meta.dirname, '../..', id, 'package.json'), 'utf8')).version as string;

  test('OS 別のダウンロードリンクは package.json の版のリリースを指す', async ({ page }) => {
    await page.goto('./desktop/');
    for (const [id, name] of [['hikidashi', 'Hikidashi'], ['shotdana', 'Shotdana'], ['komado', 'Komado']] as const) {
      const v = version(id);
      const box = page.locator(`article#${id}`);
      const base = `https://github.com/bubbleman3333/bosai_site/releases/download/${id}-v${v}/`;
      await expect(box.locator('a.dl[data-os="windows"]')).toHaveAttribute('href', `${base}${name}-Setup-${v}.exe`);
      await expect(box.locator('a.dl[data-os="mac"]')).toHaveAttribute('href', `${base}${name}-${v}-mac.dmg`);
      await expect(box.locator('a.dl[data-os="linux"]')).toHaveAttribute('href', `${base}${name}-${v}.AppImage`);
      await expect(box).toContainText(`最新版 v${v}`);
    }
    await expect(page.getByRole('heading', { name: 'はじめて開くときの警告について' })).toBeVisible();
    for (const os of ['Windows', 'Mac', 'Linux']) await expect(page.getByRole('heading', { name: os, exact: true })).toBeVisible();
    await expect(page.getByText('詳細情報', { exact: true })).toBeVisible();
  });

  test.describe('Windows で開いたとき', () => {
    test.use({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36' });
    test('Windows 版を「おすすめ」にする', async ({ page }) => {
      await page.goto('./desktop/');
      await expect(page.locator('#os-note')).toContainText('Windows');
      await expect(page.locator('a.dl.is-rec')).toHaveCount(3);
      for (const a of await page.locator('a.dl.is-rec').all()) await expect(a).toHaveAttribute('data-os', 'windows');
    });
  });
});

test('外部への通信が 0 件（全ページ・検索・お気に入りの操作中）', async ({ page }) => {
  const ext = watchExternal(page);
  for (const p of ALL_PATHS) {
    await page.goto(`./${p}`);
    await page.waitForLoadState('networkidle');
  }
  await page.goto('./');
  await page.getByLabel('やりたいことで探す').fill('画像');
  await page.getByRole('button', { name: 'Chijimiをお気に入りに追加' }).first().click();
  await page.waitForLoadState('networkidle');
  expect(ext).toEqual([]);
});

test('JavaScript なしでも一覧とリンクは読める', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4197/bosai_site/tools/shigoto/');
  await expect(page.locator('article#freelance-docs').getByRole('link', { name: '請求書の作成' })).toHaveAttribute('href', '/bosai_site/freelance-docs/seikyusho/');
  await expect(page.locator('button.fav').first()).toBeHidden();
  await ctx.close();
});
