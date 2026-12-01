import { expect, test, type Page } from '@playwright/test';
import { NOW, field, fillBasic, samplePng, tab } from './helpers.ts';

// docs/ にスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });
const toApp = (page: Page) => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 4));

async function sample(page: Page) {
  await fillBasic(page);
  await page.getByTestId('photo-input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await samplePng(page) });
  await page.getByTestId('crop-done').click();
  await tab(page, '学歴の早見表');
  await field(page, 'hayami-birth').fill('2001-03-15');
  await page.getByTestId('hayami-insert').click();
  const names = ['千代田区立千代田中学校 卒業', '東京都立千代田高等学校 普通科 入学', '東京都立千代田高等学校 普通科 卒業', '千代田大学 経済学部 経済学科 入学', '千代田大学 経済学部 経済学科 卒業'];
  for (const [i, n] of names.entries()) await field(page, `edu.${i}`).fill(n);
  for (const [i, y, m, t] of [[0, '2023', '4', '株式会社サンプル商事 入社（営業部 配属）'], [1, '', '', '現在に至る']] as const) {
    await page.getByTestId('add-work').click();
    if (y) await field(page, `work.${i}.y`).fill(y);
    if (m) await field(page, `work.${i}.m`).selectOption(m);
    await field(page, `work.${i}`).fill(t);
  }
  await page.getByTestId('add-licenses').click();
  await field(page, 'licenses.0.y').fill('2020');
  await field(page, 'licenses.0.m').selectOption('8');
  await field(page, 'licenses.0').fill('普通自動車第一種運転免許 取得');
  await field(page, 'motivation').fill('法人営業として 3 年間、中小企業のお客様 40 社を担当してきました。お客様の困りごとを聞いて提案を組み立てる仕事にやりがいを感じています。導入後の支援まで一貫して担当できる貴社の営業体制に魅力を感じ、これまでの経験を生かせると考え志望しました。');
  await page.getByTestId('wish-default').click();
  await expect(page.getByTestId('toast')).toBeHidden({ timeout: 8000 });
}

test('スクリーンショット（スマホ）', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await sample(page);
  await toApp(page);
  await shot(page, 'mobile');
  await page.getByTestId('view-preview').click();
  await page.waitForTimeout(200);
  await shot(page, 'mobile-preview');
});

test('スクリーンショット（デスクトップ）', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await sample(page);
  await page.locator('#sec-history').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.getElementById('sec-history')!.getBoundingClientRect().top + window.scrollY - 70));
  await shot(page, 'top');
  // チェックの画面は、よくある間違いを一時的に入れて撮る
  await field(page, 'edu.2').fill('〃 普通科 卒業');
  await field(page, 'work.0').fill('(株)サンプル商事 入社');
  await field(page, 'licenses.0').fill('2020年 普通免許');
  await page.getByTestId('open-checks').click();
  await shot(page, 'checks');
  await page.keyboard.press('Escape');
  await field(page, 'edu.2').fill('東京都立千代田高等学校 普通科 卒業');
  await field(page, 'work.0').fill('株式会社サンプル商事 入社（営業部 配属）');
  await field(page, 'licenses.0').fill('普通自動車第一種運転免許 取得');
  await tab(page, '学歴の早見表');
  await toApp(page);
  await shot(page, 'hayami');
  await tab(page, '文例');
  await toApp(page);
  await shot(page, 'examples');
  await tab(page, '職務経歴書');
  await page.getByTestId('cv-from-resume').click();
  await field(page, 'cv.summary').fill('大学卒業後、事務用品の商社で 3 年間、法人営業として中小企業 40 社を担当しました。');
  await toApp(page);
  await shot(page, 'cv');
  await tab(page, '履歴書');
  await page.getByTestId('theme').selectOption('dark');
  await toApp(page);
  await shot(page, 'dark');
  await page.getByTestId('theme').selectOption('light');
  // 印刷される紙面そのもの（A4 実寸）
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 800, height: 1130 });
  await expect(page.locator('#print-root')).toBeVisible();
  await page.locator('#print-root .sheet').first().screenshot({ path: 'docs/screenshot-print-1.png' });
  await page.locator('#print-root .sheet').nth(1).screenshot({ path: 'docs/screenshot-print-2.png' });
});
